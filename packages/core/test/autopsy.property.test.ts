/**
 * Property-based tests for the autopsy pipeline.
 *
 * Property 1 — Determinism (Validates: Requirements 2.6)
 *   For any generated VirtualRepo, runAutopsy(r) deep-equals runAutopsy(r).
 *
 * Property 2 — Vitality bounds (Validates: Requirements 2.4)
 *   0 ≤ vitality ≤ 100 for every repo.
 *   Adding a finding never increases vitality.
 *
 * Property 3 — Evidence is real (Validates: Requirements 2.1)
 *   For every finding f in runAutopsy(r).findings:
 *     repo.files.get(f.file)!.split('\n')[f.line - 1].trim().slice(0, 160).includes(f.evidence)
 *   and f.evidence !== ''.
 */

import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { VirtualRepo, RepoMeta, Finding } from '../src/types.js';
import { runAutopsy, computeVitality } from '../src/autopsy/runAutopsy.js';

// ---------------------------------------------------------------------------
// Dead-host snippet pool — lines that trigger various grimoire rules
// ---------------------------------------------------------------------------

/** Lines that should fire specific rules (for each file type) */
const DEAD_HOST_LINES_JS = [
  // dead-host:yql
  'var url = "https://query.yahooapis.com/v1/public/yql?q=";',
  // dead-host:yimg-weather
  'var icon = "https://s.yimg.com/zz/combo?sprites.css";',
  // dead-host:google-feed
  'var feedUrl = "https://ajax.googleapis.com/ajax/services/feed/load";',
  // dead-host:twitter-v1
  'var tweets = "https://api.twitter.com/1/statuses/user_timeline.json";',
  'var search = "https://search.twitter.com/search.json";',
  // dead-host:parse
  'Parse.initialize("key", "secret");',
  'var base = "https://api.parse.com/1/";',
  // dead-host:freebase
  'var fb = "https://www.googleapis.com/freebase/v1/search";',
  // dead-host:gmaps-v2
  'var src = "http://maps.google.com/maps?file=api&v=2&key=x";',
  // runtime:flash
  'swfobject.embedSWF("movie.swf", "myContent", "300", "120", "9.0.0");',
  '.swf")',
  // build:gulp3-array-deps
  "gulp.task('build', ['clean', 'scripts'], function() {});",
  "gulp.task('scripts', ['lint'], function() {});",
  // net:jsonp
  '$.ajax({ url: "http://api.example.com?callback=?" });',
  // web:document-write
  'document.write("<p>Hello world</p>");',
];

const DEAD_HOST_LINES_HTML = [
  // insecure:http-script
  '<script src="http://cdn.example.com/jquery.js"></script>',
  '<link href="http://cdn.example.com/style.css" rel="stylesheet">',
  // web:appcache
  '<html lang="en" manifest="app.appcache">',
];

const DEAD_PKG_JSON_SNIPPETS = [
  // build:node-sass
  '"node-sass": "^4.14.0"',
  // deps:latest-pin
  '"lodash": "latest"',
  '"moment": "latest"',
  // deps:old-node-engine — provided as full valid JSON, not mixed into lines
];

const NOISE_LINES = [
  'const x = 42;',
  '// This is a comment',
  'function hello() { return "world"; }',
  'export default {};',
  'import React from "react";',
  '',
  '  // indented comment',
  'console.log("hello");',
  'const arr = [1, 2, 3];',
  'module.exports = {};',
];

// ---------------------------------------------------------------------------
// Arbitrary helpers
// ---------------------------------------------------------------------------

/** An arbitrary that picks n items from an array (with replacement). */
function pickN<T>(arr: T[], n: number): fc.Arbitrary<T[]> {
  return fc.array(fc.constantFrom(...arr), { minLength: n, maxLength: n });
}

/** Build a random JS/TS file content: mix of noise + maybe some dead lines. */
const jsFileContent: fc.Arbitrary<string> = fc
  .tuple(
    fc.array(fc.constantFrom(...NOISE_LINES), { minLength: 2, maxLength: 8 }),
    fc.array(fc.constantFrom(...DEAD_HOST_LINES_JS), { minLength: 0, maxLength: 4 }),
    fc.array(fc.constantFrom(...NOISE_LINES), { minLength: 1, maxLength: 4 }),
  )
  .map(([before, dead, after]) => [...before, ...dead, ...after].join('\n'));

/** Build a random HTML file content. */
const htmlFileContent: fc.Arbitrary<string> = fc
  .tuple(
    fc.array(fc.constantFrom(...NOISE_LINES), { minLength: 1, maxLength: 4 }),
    fc.array(fc.constantFrom(...DEAD_HOST_LINES_HTML), { minLength: 0, maxLength: 2 }),
    fc.array(fc.constantFrom(...NOISE_LINES), { minLength: 0, maxLength: 3 }),
  )
  .map(([before, dead, after]) =>
    ['<!DOCTYPE html>', '<html>', ...before, ...dead, ...after, '</html>'].join('\n'),
  );

/** Build random package.json content — either dead or clean. */
const packageJsonContent: fc.Arbitrary<string> = fc
  .record({
    name: fc.constantFrom('my-pkg', 'example', 'widget'),
    version: fc.constantFrom('1.0.0', '2.3.1'),
    includeDead: fc.boolean(),
  })
  .map(({ name, version, includeDead }) => {
    const deps: Record<string, string> = {};
    const devDeps: Record<string, string> = {};
    if (includeDead) {
      deps['lodash'] = 'latest';
      devDeps['node-sass'] = '^4.14.0';
    } else {
      deps['lodash'] = '^4.17.21';
    }
    return JSON.stringify({ name, version, description: 'A widget', dependencies: deps, devDependencies: devDeps }, null, 2);
  });

/** Build random old-engine package.json. */
const oldEnginePackageJson: fc.Arbitrary<string> = fc
  .constantFrom(
    '{"name":"old","engines":{"node":">=0.8.0"}}',
    '{"name":"old","engines":{"node":">=6.0.0"}}',
    '{"name":"old","engines":{"node":">=10.0.0"}}',
  );

/** A unique JS-like filename. We append an index to avoid collisions. */
function jsFilename(i: number): string {
  return `src/module${i}.js`;
}

/** Build a VirtualRepo arbitrary. */
const virtualRepoArb: fc.Arbitrary<VirtualRepo> = fc
  .record({
    numJsFiles: fc.integer({ min: 1, max: 5 }),
    numHtmlFiles: fc.integer({ min: 0, max: 3 }),
    includePkg: fc.boolean(),
    includeOldEngine: fc.boolean(),
    jsContents: fc.array(jsFileContent, { minLength: 5, maxLength: 5 }),
    htmlContents: fc.array(htmlFileContent, { minLength: 3, maxLength: 3 }),
    pkgContent: packageJsonContent,
    oldEngineContent: oldEnginePackageJson,
  })
  .map(
    ({
      numJsFiles,
      numHtmlFiles,
      includePkg,
      includeOldEngine,
      jsContents,
      htmlContents,
      pkgContent,
      oldEngineContent,
    }) => {
      const files = new Map<string, string>();

      for (let i = 0; i < numJsFiles; i++) {
        files.set(jsFilename(i), jsContents[i]);
      }
      for (let i = 0; i < numHtmlFiles; i++) {
        files.set(`views/page${i}.html`, htmlContents[i]);
      }
      if (includePkg && !includeOldEngine) {
        files.set('package.json', pkgContent);
      } else if (includeOldEngine) {
        files.set('package.json', oldEngineContent);
      }

      const meta: RepoMeta = {
        name: 'test-repo',
        firstCommit: '2010-01-01T00:00:00Z',
        lastCommit: '2018-06-15T00:00:00Z',
        warnings: [],
      };

      return { files, meta };
    },
  );

// ---------------------------------------------------------------------------
// Property 1 — Determinism
// Validates: Requirements 2.6
// ---------------------------------------------------------------------------

describe('Property 1 — Determinism', () => {
  it('runAutopsy produces identical results on the same repo when called twice', () => {
    fc.assert(
      fc.property(virtualRepoArb, (repo) => {
        const first = runAutopsy(repo);
        const second = runAutopsy(repo);
        // Deep equality: same findings, same vitality, same counts, same epitaph
        expect(first).toEqual(second);
      }),
      { numRuns: 100, verbose: false },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 2 — Vitality bounds
// Validates: Requirements 2.4
// ---------------------------------------------------------------------------

describe('Property 2 — Vitality bounds', () => {
  it('vitality is always between 0 and 100 inclusive', () => {
    fc.assert(
      fc.property(virtualRepoArb, (repo) => {
        const { vitality } = runAutopsy(repo);
        expect(vitality).toBeGreaterThanOrEqual(0);
        expect(vitality).toBeLessThanOrEqual(100);
      }),
      { numRuns: 100, verbose: false },
    );
  });

  it('adding a finding for a new rule never increases vitality', () => {
    // Build an arbitrary that pairs a repo with an extra dead-host JS line
    // that is guaranteed to trigger a *new* ruleId not already fired.
    // We model this directly on computeVitality to avoid I/O side-effects.
    const findingArb: fc.Arbitrary<Finding> = fc.constantFrom(
      {
        ruleId: 'dead-host:yql',
        severity: 'fatal' as const,
        title: 'YQL',
        file: 'src/x.js',
        line: 1,
        evidence: 'query.yahooapis.com',
        cure: 'Open-Meteo',
        diedOn: '2019-01-03',
      },
      {
        ruleId: 'build:bower',
        severity: 'grave' as const,
        title: 'Bower',
        file: 'bower.json',
        line: 1,
        evidence: '"name": "x"',
        cure: 'npm',
      },
      {
        ruleId: 'web:document-write',
        severity: 'haunting' as const,
        title: 'document.write',
        file: 'src/y.js',
        line: 2,
        evidence: 'document.write(',
        cure: 'DOM APIs',
      },
    );

    fc.assert(
      fc.property(virtualRepoArb, findingArb, (repo, extraFinding) => {
        const before = runAutopsy(repo);

        // Inject extra finding into a repo that also had `runAutopsy` already computed.
        // We test computeVitality directly to model "multiset + one finding".
        const withExtra = [...before.findings, extraFinding];
        const vitalityAfter = computeVitality(withExtra);

        // Adding a finding never increases vitality.
        expect(vitalityAfter).toBeLessThanOrEqual(before.vitality);
      }),
      { numRuns: 100, verbose: false },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 3 — Evidence is real
// Validates: Requirements 2.1
// ---------------------------------------------------------------------------

describe('Property 3 — Evidence is real', () => {
  it('every finding evidence is a non-empty substring of the actual file line', () => {
    fc.assert(
      fc.property(virtualRepoArb, (repo) => {
        const { findings } = runAutopsy(repo);
        for (const f of findings) {
          // evidence must not be empty
          expect(f.evidence).not.toBe('');

          const fileContent = repo.files.get(f.file);
          expect(fileContent).toBeDefined();

          const lines = fileContent!.split('\n');
          // line is 1-based
          const rawLine = lines[f.line - 1];
          expect(rawLine).toBeDefined();

          const lineText = rawLine.trim().slice(0, 160);
          expect(lineText).toContain(f.evidence);
        }
      }),
      { numRuns: 100, verbose: false },
    );
  });
});
