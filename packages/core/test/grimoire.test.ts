import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { grimoireRules, lineMatcher } from '../src/grimoire/rules.js';
import type { Rule } from '../src/types.js';

const FIXTURE_DIR = join(__dirname, 'fixtures', 'simpleweather');

interface Hit {
  file: string;
  line: number;
  evidence: string;
}

/** Run one rule over a files map, honouring appliesTo. */
function runRule(rule: Rule, files: Map<string, string>): Hit[] {
  const hits: Hit[] = [];
  for (const [path, content] of [...files.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!rule.appliesTo.test(path)) continue;
    for (const { line, evidence } of rule.match(content, path)) {
      hits.push({ file: path, line, evidence });
    }
  }
  return hits;
}

function loadFixture(): Map<string, string> {
  const files = new Map<string, string>();
  for (const name of readdirSync(FIXTURE_DIR).sort()) {
    files.set(name, readFileSync(join(FIXTURE_DIR, name), 'utf8'));
  }
  return files;
}

function rule(id: string): Rule {
  const found = grimoireRules.find((r) => r.id === id);
  if (!found) throw new Error(`unknown rule id: ${id}`);
  return found;
}

describe('lineMatcher', () => {
  it('reports one finding per line with correct line numbers', () => {
    const content = 'first\nsecond foo\nthird\nfourth foo\n';
    const hits = lineMatcher(/foo/)(content);
    expect(hits.map((h) => h.line)).toEqual([2, 4]);
    expect(hits[0].evidence).toBe('second foo');
  });

  it('deduplicates multiple matches on the same line', () => {
    const hits = lineMatcher(/oo/)('foo foo\nbar\n');
    expect(hits).toHaveLength(1);
    expect(hits[0].line).toBe(1);
  });

  it('trims and truncates evidence to 160 characters', () => {
    const long = 'x'.repeat(300);
    const content = `   ${long}   `;
    const hits = lineMatcher(/x/)(content);
    expect(hits).toHaveLength(1);
    expect(hits[0].evidence).toBe(long.slice(0, 160));
    expect(hits[0].evidence.length).toBeLessThanOrEqual(160);
  });

  it('never reports a line the file does not contain', () => {
    const hits = lineMatcher(/baz/)('a\nb\n');
    expect(hits).toHaveLength(0);
  });
});

describe('rule table', () => {
  it('is in the normative order', () => {
    expect(grimoireRules.map((r) => r.id)).toEqual([
      'dead-host:yql',
      'dead-host:yimg-weather',
      'dead-host:google-feed',
      'dead-host:twitter-v1',
      'dead-host:parse',
      'dead-host:freebase',
      'dead-host:gmaps-v2',
      'runtime:flash',
      'build:gulp3-array-deps',
      'build:node-sass',
      'build:compass',
      'build:bower',
      'insecure:http-script',
      'net:jsonp',
      'deps:latest-pin',
      'deps:old-node-engine',
      'deps:old-jquery',
      'web:appcache',
      'web:document-write',
    ]);
  });

  it('charges severity metadata from the design table', () => {
    const severities = new Map(grimoireRules.map((r) => [r.id, r.severity] as const));
    expect(severities.get('dead-host:yql')).toBe('fatal');
    expect(severities.get('build:bower')).toBe('grave');
    expect(severities.get('deps:old-jquery')).toBe('haunting');
    expect(rule('dead-host:yql').diedOn).toBe('2019-01-03');
    expect(rule('build:bower').diedOn).toBeUndefined();
  });
});

describe('dead-host rules (synthetic)', () => {
  it('yql matches query.yahooapis.com lines', () => {
    const content = "var a = 1;\nvar u = 'https://query.yahooapis.com/v1/public/yql';\n";
    const hits = runRule(rule('dead-host:yql'), new Map([['a.js', content]]));
    expect(hits).toHaveLength(1);
    expect(hits[0].line).toBe(2);
    expect(hits[0].evidence).toContain('query.yahooapis.com');
  });

  it('yimg matches both CDN prefixes', () => {
    const content = [
      "t = 'https://s.yimg.com/zz/combo?a/x.png';",
      "i = 'https://s.yimg.com/os/mit/media/m/icons/l.png';",
      "ok = 'https://example.com/img.png';",
    ].join('\n');
    const hits = runRule(rule('dead-host:yimg-weather'), new Map([['a.js', content]]));
    expect(hits.map((h) => h.line)).toEqual([1, 2]);
  });

  it('google-feed, twitter-v1, parse, freebase, gmaps-v2 match their hosts', () => {
    const cases: Array<[string, string]> = [
      ['dead-host:google-feed', "url('https://ajax.googleapis.com/ajax/services/feed/load');"],
      ['dead-host:twitter-v1', "fetch('https://api.twitter.com/1.1/search/tweets.json');"],
      ['dead-host:twitter-v1', "fetch('https://search.twitter.com/search.json');"],
      ['dead-host:parse', 'Parse.initialize("k", "s");'],
      ['dead-host:freebase', "q('https://www.googleapis.com/freebase/v1/topic');"],
      ['dead-host:gmaps-v2', "src='http://maps.google.com/maps?file=api&v=2&key=k';"],
    ];
    for (const [id, line] of cases) {
      const files = new Map([['a.js', `noise\n${line}\n`]]);
      const hits = runRule(rule(id), files);
      expect(hits, id).toHaveLength(1);
      expect(hits[0].line).toBe(2);
    }
  });

  it('host rules do not fire on unrelated hosts', () => {
    const content = "u = 'https://api.open-meteo.com/v1/forecast';\n";
    for (const id of ['dead-host:yql', 'dead-host:yimg-weather', 'dead-host:google-feed']) {
      expect(runRule(rule(id), new Map([['a.js', content]]))).toHaveLength(0);
    }
  });
});

describe('runtime:flash (synthetic)', () => {
  it('matches swfobject, mime type and .swf string literals', () => {
    const content = [
      'swfobject.embedSWF("x", "y", 1, 2, "9");',
      "var m = 'application/x-shockwave-flash';",
      "var p = 'media/player.swf?config=x';",
      'var ok = "weather";',
    ].join('\n');
    const hits = runRule(rule('runtime:flash'), new Map([['a.js', content]]));
    expect(hits.map((h) => h.line)).toEqual([1, 2, 3]);
  });
});

describe('build rules (synthetic)', () => {
  it('gulp3 fires only on array-literal second args', () => {
    const content = [
      "gulp.task('lint', function () {",
      "gulp.task('build', ['lint'], function () {",
      "gulp.task('bump', function () {",
      "gulp.task('tag', [ 'bump' ], function () {",
    ].join('\n');
    const hits = runRule(rule('build:gulp3-array-deps'), new Map([['gulpfile.js', content]]));
    expect(hits.map((h) => h.line)).toEqual([2, 4]);
  });

  it('node-sass fires on the dep key in package.json only', () => {
    const pkg = '{\n  "devDependencies": {\n    "node-sass": "^4.14.1"\n  }\n}\n';
    expect(runRule(rule('build:node-sass'), new Map([['package.json', pkg]]))).toHaveLength(1);
    // same text in a random js file: appliesTo must reject it
    expect(runRule(rule('build:node-sass'), new Map([['src/x.js', pkg]]))).toHaveLength(0);
  });

  it('compass fires on grunt-contrib-compass in manifests and on config.rb', () => {
    const pkg = '{ "devDependencies": { "grunt-contrib-compass": "^1.0.0" } }\n';
    expect(runRule(rule('build:compass'), new Map([['package.json', pkg]]))).toHaveLength(1);
    const config = "require 'compass'\nhttp_path = '/'\n";
    const hits = runRule(rule('build:compass'), new Map([['config.rb', config]]));
    expect(hits).toHaveLength(1);
    expect(hits[0].evidence).toContain("require 'compass'");
    // nested config.rb is not top-level
    expect(
      runRule(rule('build:compass'), new Map([['sub/config.rb', config]])),
    ).toHaveLength(0);
  });

  it('bower presence rule yields one finding at the first key line of root bower.json', () => {
    const bower = '{\n  "name": "x",\n  "dependencies": {}\n}\n';
    const hits = runRule(rule('build:bower'), new Map([['bower.json', bower]]));
    expect(hits).toHaveLength(1);
    expect(hits[0].line).toBe(2);
    expect(hits[0].evidence).toBe('"name": "x",');
    // nested bower.json is not root
    expect(runRule(rule('build:bower'), new Map([['vendor/bower.json', bower]]))).toHaveLength(0);
  });
});

describe('insecure:http-script (synthetic)', () => {
  it('matches script, async script and link over http', () => {
    const html = [
      '<script src="http://cdn.example.com/a.js"></script>',
      '<script src="https://ok.example.com/a.js"></script>',
      '<script async src="http://cdn.example.com/b.js"></script>',
      '<link rel="stylesheet" href="http://cdn.example.com/c.css">',
      '<link rel="stylesheet" href="https://ok.example.com/c.css">',
    ].join('\n');
    const hits = runRule(rule('insecure:http-script'), new Map([['index.html', html]]));
    expect(hits.map((h) => h.line)).toEqual([1, 3, 4]);
  });

  it('does not fire on js files', () => {
    const js = 'var s = \'<script src="http://x/y.js"></script>\';\n';
    expect(
      runRule(rule('insecure:http-script'), new Map([['a.js', js]])),
    ).toHaveLength(0);
  });
});

describe('net:jsonp (synthetic)', () => {
  it('matches callback=?', () => {
    const content = "$.getJSON(url + '&callback=?', fn);\n";
    const hits = runRule(rule('net:jsonp'), new Map([['a.js', content]]));
    expect(hits).toHaveLength(1);
    expect(hits[0].evidence).toContain('callback=?');
  });
});

describe('deps rules (synthetic)', () => {
  it('latest-pin fires per "latest" version value in package.json and bower.json', () => {
    const pkg = '{\n  "devDependencies": {\n    "gulp": "latest",\n    "sass": "^1.0.0"\n  }\n}\n';
    const hits = runRule(rule('deps:latest-pin'), new Map([['package.json', pkg]]));
    expect(hits.map((h) => h.line)).toEqual([3]);
    const other = '{ "latest": "not-a-value" }\n';
    expect(
      runRule(rule('deps:latest-pin'), new Map([['component.json', other]])),
    ).toHaveLength(0);
  });

  it('old-node-engine parses majors after >=/^/~ and only fires below 12', () => {
    const cases: Array<[string, number | null]> = [
      ['>=0.8.0', 3],
      ['>= 8', 3],
      ['^10.0.0', 3],
      ['>=12.0.0', null],
      ['>=20', null],
    ];
    for (const [version, expectedLine] of cases) {
      const pkg = `{\n  "engines": {\n    "node": "${version}"\n  }\n}\n`;
      const hits = runRule(rule('deps:old-node-engine'), new Map([['package.json', pkg]]));
      if (expectedLine === null) {
        expect(hits, version).toHaveLength(0);
      } else {
        expect(hits, version).toHaveLength(1);
        expect(hits[0].line).toBe(expectedLine);
        expect(hits[0].evidence).toContain(`"node": "${version}"`);
      }
    }
    // node key outside an engines block does not fire
    const noEngines = '{ "scripts": { "node": ">=0.8.0" } }\n';
    expect(
      runRule(rule('deps:old-node-engine'), new Map([['package.json', noEngines]])),
    ).toHaveLength(0);
  });

  it('old-jquery matches CDN major 1/2 and manifest floors/pins, not * or 3.x', () => {
    const html = [
      '<script src="https://code.jquery.com/jquery/2.0.2/jquery.min.js"></script>',
      '<script src="https://code.jquery.com/jquery/3.7.1/jquery.min.js"></script>',
    ].join('\n');
    const hits = runRule(rule('deps:old-jquery'), new Map([['index.html', html]]));
    expect(hits.map((h) => h.line)).toEqual([1]);

    const bower = '{\n  "dependencies": {\n    "jquery": ">= 1.2.0"\n  }\n}\n';
    const bowerHits = runRule(rule('deps:old-jquery'), new Map([['bower.json', bower]]));
    expect(bowerHits).toHaveLength(1);
    expect(bowerHits[0].evidence).toContain('>= 1.2.0');

    for (const version of ['*', '>=3.0.0', '^3.7.1', '>= 1.2.0']) {
      const pkg = `{\n  "dependencies": {\n    "jquery": "${version}"\n  }\n}\n`;
      const hits = runRule(rule('deps:old-jquery'), new Map([['package.json', pkg]]));
      if (version === '>= 1.2.0') {
        expect(hits).toHaveLength(1);
      } else {
        expect(hits, version).toHaveLength(0);
      }
    }
  });
});

describe('web rules (synthetic)', () => {
  it('appcache fires on html manifest attribute', () => {
    const html = '<html lang="en" manifest="cache.appcache">\n</html>\n';
    const hits = runRule(rule('web:appcache'), new Map([['index.html', html]]));
    expect(hits).toHaveLength(1);
    expect(runRule(rule('web:appcache'), new Map([['a.js', html]]))).toHaveLength(0);
  });

  it('document-write fires on the call', () => {
    const content = 'document.write(\'<b>hi</b>\');\n';
    expect(runRule(rule('web:document-write'), new Map([['a.js', content]]))).toHaveLength(1);
  });
});

describe('simpleweather fixture', () => {
  const fixture = loadFixture();

  function hits(id: string): Hit[] {
    return runRule(rule(id), fixture);
  }

  it('dead-host:yql fires once at line 24', () => {
    expect(hits('dead-host:yql')).toEqual([
      { file: 'jquery.simpleWeather.js', line: 24, evidence: expect.any(String) },
    ]);
  });

  it('dead-host:yimg-weather fires on exactly the 5 real lines', () => {
    expect(hits('dead-host:yimg-weather').map((h) => h.line)).toEqual([51, 86, 87, 106, 107]);
    expect(new Set(hits('dead-host:yimg-weather').map((h) => h.file))).toEqual(
      new Set(['jquery.simpleWeather.js']),
    );
  });

  it('build:gulp3-array-deps fires on the two array tasks', () => {
    const h = hits('build:gulp3-array-deps');
    expect(h).toHaveLength(2);
    expect(h.every((x) => x.file === 'gulpfile.js')).toBe(true);
    expect(h.every((x) => x.evidence.includes('gulp.task('))).toBe(true);
  });

  it('build:bower fires once at the first key line', () => {
    expect(hits('build:bower')).toEqual([
      { file: 'bower.json', line: 2, evidence: '"name": "simpleWeather",' },
    ]);
  });

  it('insecure:http-script fires on the four http includes', () => {
    const h = hits('insecure:http-script');
    expect(h.map((x) => x.line)).toEqual([53, 68, 74, 75]);
    expect(new Set(h.map((x) => x.file))).toEqual(new Set(['index.html']));
  });

  it('net:jsonp fires once at line 24', () => {
    expect(hits('net:jsonp').map((x) => x.line)).toEqual([24]);
  });

  it('deps:latest-pin fires on the 8 latest pins in package.json', () => {
    const h = hits('deps:latest-pin');
    expect(h).toHaveLength(8);
    expect(new Set(h.map((x) => x.file))).toEqual(new Set(['package.json']));
  });

  it('deps:old-node-engine fires once at the engines line', () => {
    const h = hits('deps:old-node-engine');
    expect(h).toHaveLength(1);
    expect(h[0].file).toBe('package.json');
    expect(h[0].evidence).toContain('"node": ">=0.8.0"');
  });

  it('deps:old-jquery fires on CDN and manifest floors (3 findings, see report)', () => {
    const h = hits('deps:old-jquery');
    expect(h.map((x) => `${x.file}:${x.line}`).sort()).toEqual([
      'bower.json:12',
      'index.html:74',
      'simpleweather.jquery.json:31',
    ]);
  });

  it('no other rule fires on the fixture', () => {
    const expectedFiring = new Set([
      'dead-host:yql',
      'dead-host:yimg-weather',
      'build:gulp3-array-deps',
      'build:bower',
      'insecure:http-script',
      'net:jsonp',
      'deps:latest-pin',
      'deps:old-node-engine',
      'deps:old-jquery',
    ]);
    const firing = new Set(
      grimoireRules.filter((r) => runRule(r, fixture).length > 0).map((r) => r.id),
    );
    expect(firing).toEqual(expectedFiring);
  });

  it('every finding evidence is a real line of its own file', () => {
    for (const r of grimoireRules) {
      for (const hit of runRule(r, fixture)) {
        const line = fixture.get(hit.file)!.split('\n')[hit.line - 1];
        expect(line, `${r.id} ${hit.file}:${hit.line}`).toBeDefined();
        expect(line.trim().slice(0, 160).includes(hit.evidence)).toBe(true);
      }
    }
  });
});
