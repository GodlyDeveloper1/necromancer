/**
 * The grimoire: the ordered rule table that decides why a project died.
 *
 * Rules are data. Table order is NORMATIVE: it is the tie-break for
 * `causeOfDeath` and for output ordering (design convention 5).
 * Every match function is pure: (content, path) -> findings, no I/O,
 * no clock, no randomness.
 */

import type { Rule } from '../types.js';

export interface LineEvidence {
  line: number;
  evidence: string;
}

const MAX_EVIDENCE_CHARS = 160;

/** Compile a regex with the `g` and `m` flags (lineMatcher contract). */
function ensureFlags(re: RegExp): RegExp {
  let flags = re.flags;
  if (!flags.includes('g')) flags += 'g';
  if (!flags.includes('m')) flags += 'm';
  return new RegExp(re.source, flags);
}

/** 1-based line number of a character index. */
function lineOfIndex(content: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < content.length; i++) {
    if (content.charCodeAt(i) === 10) line++;
  }
  return line;
}

/** The raw text of a 1-based line, trimmed, truncated to 160 chars (convention 3). */
export function lineEvidence(content: string, line: number): string {
  const text = content.split('\n')[line - 1] ?? '';
  return text.trim().slice(0, MAX_EVIDENCE_CHARS);
}

/**
 * Build a line-oriented matcher from a regex. Walks `String.matchAll`,
 * derives the line by counting newlines before the match index, and
 * returns one `{line, evidence}` per line (even if the regex could match
 * twice on that line). Evidence is the whole matching line, trimmed,
 * truncated to 160 characters.
 */
export function lineMatcher(re: RegExp): (content: string) => LineEvidence[] {
  const regex = ensureFlags(re);
  return (content: string): LineEvidence[] => {
    const results: LineEvidence[] = [];
    const seenLines = new Set<number>();
    for (const match of content.matchAll(regex)) {
      if (match[0].length === 0) continue;
      const line = lineOfIndex(content, match.index ?? 0);
      if (seenLines.has(line)) continue;
      seenLines.add(line);
      results.push({ line, evidence: lineEvidence(content, line) });
    }
    return results;
  };
}

// ---------------------------------------------------------------------------
// Path filters (appliesTo)
// ---------------------------------------------------------------------------

const SOURCE_FILES = /\.(?:js|mjs|cjs|ts|tsx)$/;
const MARKUP_FILES = /\.(?:html|htm)$/;
const SOURCE_OR_MARKUP = /\.(?:js|mjs|cjs|ts|tsx|html|htm)$/;
const SOURCE_OR_MANIFEST = /\.(?:js|mjs|cjs|ts|tsx|json|html|htm)$/;
const PACKAGE_JSON = /(?:^|\/)package\.json$/;
const ROOT_BOWER_JSON = /^bower\.json$/;
const ROOT_CONFIG_RB = /^config\.rb$/;
const NPM_OR_BOWER_MANIFEST = /(?:^|\/)(?:package|bower)\.json$/;
const MANIFESTS = /(?:^|\/)(?:package\.json|bower\.json|component\.json|simpleweather\.jquery\.json)$/;
const MANIFESTS_OR_CONFIG_RB =
  /(?:^|\/)(?:package\.json|bower\.json|component\.json|simpleweather\.jquery\.json)$|^config\.rb$/;
const MANIFESTS_OR_SOURCE_OR_MARKUP =
  /(?:^|\/)(?:package\.json|bower\.json|component\.json|simpleweather\.jquery\.json)$|\.(?:js|mjs|cjs|ts|tsx|html|htm)$/;

// ---------------------------------------------------------------------------
// Version helpers
// ---------------------------------------------------------------------------

/** First integer of a version/range string after optional `>=`/`^`/`~`/`v`. */
export function majorOf(version: string): number | null {
  const m = version.match(/^v?(?:>=|\^|~)?\s*(\d+)/);
  return m ? Number.parseInt(m[1], 10) : null;
}

/** Does a jquery version range permit 1.x/2.x (pin or floor below 3)? */
function permitsLegacyJquery(version: string): boolean {
  const trimmed = version.trim();
  if (trimmed === '' || trimmed === '*' || trimmed === 'latest') return false;
  const m = trimmed.match(/^(>=|~|\^)?\s*v?(\d+)/);
  if (!m) return false;
  const major = Number.parseInt(m[2], 10);
  if (m[1] === '>=') return major < 3; // a floor below 3 permits 1.x/2.x
  return major === 1 || major === 2; // pin / caret / tilde on 1.x or 2.x
}

// ---------------------------------------------------------------------------
// The rule table (order is normative)
// ---------------------------------------------------------------------------

export const grimoireRules: Rule[] = [
  {
    id: 'dead-host:yql',
    severity: 'fatal',
    title: 'Yahoo YQL API is retired',
    cure: 'Open-Meteo (api.open-meteo.com) or the API\'s modern equivalent',
    diedOn: '2019-01-03',
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/query\.yahooapis\.com/)(content),
  },
  {
    id: 'dead-host:yimg-weather',
    severity: 'fatal',
    title: 'Yahoo weather icon CDN is gone',
    cure: 'Self-hosted SVG icon set',
    diedOn: '2019-01-03',
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/s\.yimg\.com\/zz\/combo|s\.yimg\.com\/os\/mit\/media/)(content),
  },
  {
    id: 'dead-host:google-feed',
    severity: 'fatal',
    title: 'Google Feed API is shut down',
    cure: 'Server-side RSS fetch / rss2json',
    diedOn: '2016-12-15',
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/ajax\.googleapis\.com\/ajax\/services\/feed/)(content),
  },
  {
    id: 'dead-host:twitter-v1',
    severity: 'fatal',
    title: 'Twitter API v1 endpoints are gone',
    cure: 'Remove or proxy via official API',
    diedOn: '2013-06-11',
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) =>
      lineMatcher(/api\.twitter\.com\/1(?:\.\d+)?\/|search\.twitter\.com/)(content),
  },
  {
    id: 'dead-host:parse',
    severity: 'fatal',
    title: 'Parse.com hosted backend shut down',
    cure: 'Self-hosted Parse Server / Supabase',
    diedOn: '2017-01-30',
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/api\.parse\.com|Parse\.initialize\(/)(content),
  },
  {
    id: 'dead-host:freebase',
    severity: 'fatal',
    title: 'Google Freebase API shut down',
    cure: 'Wikidata',
    diedOn: '2016-05-02',
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/googleapis\.com\/freebase/)(content),
  },
  {
    id: 'dead-host:gmaps-v2',
    severity: 'fatal',
    title: 'Google Maps JavaScript API v2 removed',
    cure: 'Maps JS API v3 / Leaflet',
    diedOn: '2013-11-19',
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) =>
      lineMatcher(/maps\.google\.com\/maps\?file=api&v=2/)(content),
  },
  {
    id: 'runtime:flash',
    severity: 'fatal',
    title: 'Adobe Flash Player end-of-life',
    cure: 'HTML5 canvas/video',
    diedOn: '2020-12-31',
    appliesTo: SOURCE_OR_MARKUP,
    match: (content) =>
      lineMatcher(
        /swfobject|application\/x-shockwave-flash|(['"])[^'"\n]*\.swf[^'"\n]*\1/i,
      )(content),
  },
  {
    id: 'build:gulp3-array-deps',
    severity: 'fatal',
    title: 'Gulp 3 array task dependencies (rejected by Gulp 4+)',
    cure: 'Vite / npm scripts or gulp.series',
    appliesTo: SOURCE_FILES,
    match: (content) =>
      lineMatcher(/gulp\.task\(\s*(['"])[^'"]*\1\s*,\s*\[/)(content),
  },
  {
    id: 'build:node-sass',
    severity: 'fatal',
    title: 'node-sass dependency (deprecated, fails on modern Node)',
    cure: 'sass (Dart Sass)',
    appliesTo: PACKAGE_JSON,
    match: (content) => lineMatcher(/"node-sass"\s*:/)(content),
  },
  {
    id: 'build:compass',
    severity: 'fatal',
    title: 'Compass (Ruby Sass) build chain is dead',
    cure: 'Dart Sass',
    appliesTo: MANIFESTS_OR_CONFIG_RB,
    match: (content, path) => {
      const base = path.split('/').pop() ?? path;
      if (base === 'config.rb') return lineMatcher(/compass/i)(content);
      return lineMatcher(/grunt-contrib-compass/)(content);
    },
  },
  {
    id: 'build:bower',
    severity: 'grave',
    title: 'Bower package manager is abandoned',
    cure: 'npm',
    appliesTo: ROOT_BOWER_JSON,
    // Presence rule: ONE finding per file, at the first `"key":` line.
    match: (content) => {
      const m = content.match(/"[^"\n]+"\s*:/);
      if (!m || m.index === undefined) return [];
      const line = lineOfIndex(content, m.index);
      return [{ line, evidence: lineEvidence(content, line) }];
    },
  },
  {
    id: 'insecure:http-script',
    severity: 'grave',
    title: 'Insecure http:// script and style includes',
    cure: 'HTTPS / npm package',
    appliesTo: MARKUP_FILES,
    match: (content) =>
      lineMatcher(/<(?:script|link)\b[^>]*?\s(?:src|href)\s*=\s*"http:\/\//i)(content),
  },
  {
    id: 'net:jsonp',
    severity: 'grave',
    title: 'JSONP pattern (callback=?)',
    cure: 'fetch + CORS',
    appliesTo: SOURCE_FILES,
    match: (content) => lineMatcher(/callback=\?/)(content),
  },
  {
    id: 'deps:latest-pin',
    severity: 'grave',
    title: '"latest" dependency pin',
    cure: 'pinned semver',
    appliesTo: NPM_OR_BOWER_MANIFEST,
    match: (content) => lineMatcher(/:\s*"latest"/)(content),
  },
  {
    id: 'deps:old-node-engine',
    severity: 'grave',
    title: 'engines.node below Node 12',
    cure: '>=20',
    appliesTo: MANIFESTS,
    match: (content) => {
      const results: LineEvidence[] = [];
      for (const engines of content.matchAll(/"engines"\s*:\s*\{/g)) {
        const bodyStart = (engines.index ?? 0) + engines[0].length;
        const bodyEnd = content.indexOf('}', bodyStart);
        if (bodyEnd === -1) continue;
        const body = content.slice(bodyStart, bodyEnd);
        for (const node of body.matchAll(/"node"\s*:\s*"([^"]*)"/g)) {
          const major = majorOf(node[1]);
          if (major === null || major >= 12) continue;
          const line = lineOfIndex(content, bodyStart + (node.index ?? 0));
          results.push({ line, evidence: lineEvidence(content, line) });
        }
      }
      return results;
    },
  },
  {
    id: 'deps:old-jquery',
    severity: 'haunting',
    title: 'jQuery 1.x/2.x in use',
    cure: 'jQuery 3.7 or vanilla',
    appliesTo: MANIFESTS_OR_SOURCE_OR_MARKUP,
    match: (content) => {
      const results: LineEvidence[] = [];
      const seen = new Set<number>();
      const push = (line: number): void => {
        if (seen.has(line)) return;
        seen.add(line);
        results.push({ line, evidence: lineEvidence(content, line) });
      };
      // CDN paths like .../jquery/2.0.2/ (major 1 or 2)
      for (const m of content.matchAll(/\/jquery\/([12])(?:\.\d+)+\//g)) {
        push(lineOfIndex(content, m.index ?? 0));
      }
      // jquery dependency in a manifest, pinned or floored to 1.x/2.x
      for (const m of content.matchAll(/"jquery"\s*:\s*"([^"]*)"/g)) {
        if (!permitsLegacyJquery(m[1])) continue;
        push(lineOfIndex(content, m.index ?? 0));
      }
      return results;
    },
  },
  {
    id: 'web:appcache',
    severity: 'haunting',
    title: 'AppCache manifest attribute',
    cure: 'Service worker',
    appliesTo: MARKUP_FILES,
    match: (content) => lineMatcher(/<html\b[^>]*?\smanifest\s*=\s*["']/i)(content),
  },
  {
    id: 'web:document-write',
    severity: 'haunting',
    title: 'document.write usage',
    cure: 'DOM APIs',
    appliesTo: SOURCE_FILES,
    match: (content) => lineMatcher(/document\.write\s*\(/)(content),
  },
];

/** Index of a rule id in the normative table order. */
export function ruleIndexOf(id: string): number {
  return grimoireRules.findIndex((rule) => rule.id === id);
}
