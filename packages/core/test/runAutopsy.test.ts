import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runAutopsy } from '../src/autopsy/runAutopsy.js';
import type { VirtualRepo } from '../src/types.js';

const FIXTURE = join(__dirname, 'fixtures', 'simpleweather');

function fixtureRepo(firstCommit?: string, lastCommit?: string): VirtualRepo {
  const files = new Map<string, string>([
    ['jquery.simpleWeather.js', readFileSync(join(FIXTURE, 'jquery.simpleWeather.js'), 'utf8')],
    ['gulpfile.js', readFileSync(join(FIXTURE, 'gulpfile.js'), 'utf8')],
    ['index.html', readFileSync(join(FIXTURE, 'index.html'), 'utf8')],
    ['package.json', readFileSync(join(FIXTURE, 'package.json'), 'utf8')],
    ['bower.json', readFileSync(join(FIXTURE, 'bower.json'), 'utf8')],
  ]);
  return {
    files,
    meta: {
      name: 'simpleWeather',
      firstCommit,
      lastCommit,
      warnings: [],
    },
  };
}

function repoWith(files: Record<string, string>, meta: Partial<VirtualRepo['meta']> = {}): VirtualRepo {
  return {
    files: new Map(Object.entries(files)),
    meta: { name: 'test-repo', warnings: [], ...meta },
  };
}

describe('runAutopsy — sorting (convention 5)', () => {
  it('sorts findings by severity rank, then ruleId, then file, then line', () => {
    const repo = repoWith({
      'a.js': 'document.write(1);\ndocument.write(2);\n',
      'b.js': 'query.yahooapis.com\napi.parse.com\n',
      'c.js': 'query.yahooapis.com\n',
    });
    const { findings } = runAutopsy(repo);
    expect(findings.length).toBeGreaterThan(0);
    const key = (i: number) =>
      `${findings[i].severity}|${findings[i].ruleId}|${findings[i].file}|${findings[i].line}`;
    const rank = (s: string) => ({ fatal: 0, grave: 1, haunting: 2 })[s as 'fatal'] ?? 3;
    for (let i = 1; i < findings.length; i++) {
      const a = findings[i - 1];
      const b = findings[i];
      const cmp =
        rank(a.severity) - rank(b.severity) ||
        (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0) ||
        (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) ||
        a.line - b.line;
      expect(cmp).toBeLessThanOrEqual(0);
    }
    expect(key(0)).toBe('fatal|dead-host:parse|b.js|2');
  });

  it('is deterministic across runs', () => {
    const repo = fixtureRepo('2013-05-01T00:00:00Z', '2019-01-03T00:00:00Z');
    const a = runAutopsy(repo);
    const b = runAutopsy(repo);
    expect(a).toEqual(b);
  });
});

describe('runAutopsy — vitality (convention 2: per distinct ruleId)', () => {
  it('charges once per rule even when the rule fires on many lines', () => {
    const yqlLines = Array.from({ length: 9 }, () => 'query.yahooapis.com').join('\n');
    const repo = repoWith({ 'a.js': yqlLines });
    const { vitality, counts, findings } = runAutopsy(repo);
    expect(findings).toHaveLength(9);
    expect(counts.fatal).toBe(9);
    expect(vitality).toBe(75);
  });

  it('sums one charge per distinct rule across severities and floors at 0', () => {
    const repo = repoWith({
      'a.js': 'query.yahooapis.com\napi.parse.com\ndocument.write(1);\n',
      'b.html': '<script src="http://x/y.js"></script>\n',
    });
    // 2 fatal (50) + 1 grave (10) + 1 haunting (3)
    const { vitality } = runAutopsy(repo);
    expect(vitality).toBe(100 - 25 - 25 - 10 - 3);
  });

  it('floors vitality at 0 for a fully dead repo', () => {
    const repo = fixtureRepo();
    const { vitality } = runAutopsy(repo);
    expect(vitality).toBe(0);
  });

  it('gives an empty repo vitality 100 and zero counts', () => {
    const { vitality, counts, findings, causeOfDeath } = runAutopsy(repoWith({}));
    expect(vitality).toBe(100);
    expect(counts).toEqual({ fatal: 0, grave: 0, haunting: 0 });
    expect(findings).toHaveLength(0);
    expect(causeOfDeath).toBeNull();
  });
});

describe('runAutopsy — cause of death (2.3)', () => {
  it('breaks the 2019-01-03 tie by rule table order: yql beats yimg-weather', () => {
    const repo = fixtureRepo();
    const { causeOfDeath } = runAutopsy(repo);
    expect(causeOfDeath?.ruleId).toBe('dead-host:yql');
    expect(causeOfDeath?.diedOn).toBe('2019-01-03');
  });

  it('picks the earliest diedOn across fatal rules', () => {
    const repo = repoWith({
      'a.js': 'query.yahooapis.com\n',
      'b.js': 'api.twitter.com/1/statuses\n',
    });
    const { causeOfDeath } = runAutopsy(repo);
    expect(causeOfDeath?.ruleId).toBe('dead-host:twitter-v1'); // 2013-06-11 beats 2019-01-03
  });

  it('returns null when there are no fatal findings', () => {
    const repo = repoWith({
      'a.js': 'document.write(1);\n',
      'index.html': '<script src="http://x/y.js"></script>\n',
    });
    const { causeOfDeath } = runAutopsy(repo);
    expect(causeOfDeath).toBeNull();
  });
});

describe('runAutopsy — counts (per finding)', () => {
  it('counts findings per severity, not per rule', () => {
    const repo = repoWith({
      'a.js': 'query.yahooapis.com\ns.yimg.com/zz/combo\ns.yimg.com/zz/combo\n',
    });
    const { counts, findings } = runAutopsy(repo);
    expect(findings).toHaveLength(3);
    expect(counts.fatal).toBe(3);
    expect(counts.grave).toBe(0);
    expect(counts.haunting).toBe(0);
  });
});

describe('runAutopsy — epitaph (convention 7)', () => {
  it('uses the package.json description first sentence with years', () => {
    const repo = fixtureRepo('2013-05-01T00:00:00Z', '2019-01-03T00:00:00Z');
    const { epitaph } = runAutopsy(repo);
    expect(epitaph).toBe(
      'Here lies simpleWeather. 2013–2019. A simple jQuery plugin to display current weather data for any location and doesn\'t get in your way.',
    );
  });

  it('omits the years clause when commits are unknown', () => {
    const repo = fixtureRepo();
    const { epitaph } = runAutopsy(repo);
    expect(epitaph).toBe(
      'Here lies simpleWeather. A simple jQuery plugin to display current weather data for any location and doesn\'t get in your way.',
    );
  });

  it('omits the years clause when only one bound is known', () => {
    const repo = fixtureRepo('2013-05-01T00:00:00Z', undefined);
    const { epitaph } = runAutopsy(repo);
    expect(epitaph.startsWith('Here lies simpleWeather. ')).toBe(true);
    expect(epitaph).not.toContain('2013–');
  });

  it('falls back to the README first prose sentence when package.json has no description', () => {
    const repo = repoWith(
      {
        'README.md': '# Title\n[![badge](http://x)]\n\nA modern repo doing things.\nMore text.\n',
      },
      { firstCommit: '2020-01-01T00:00:00Z', lastCommit: '2024-06-01T00:00:00Z' },
    );
    const { epitaph } = runAutopsy(repo);
    expect(epitaph).toBe('Here lies test-repo. 2020–2024. A modern repo doing things.');
  });

  it('renders just the name when no description is available anywhere', () => {
    const { epitaph } = runAutopsy(repoWith({}, {}));
    expect(epitaph).toBe('Here lies test-repo.');
  });
});

describe('runAutopsy — findings shape (2.1)', () => {
  it('produces findings with evidence from the actual file line', () => {
    const content = 'var x = 1;\nquery.yahooapis.com/v1/public\nvar y = 2;\n';
    const repo = repoWith({ 'a.js': content });
    const { findings } = runAutopsy(repo);
    const yql = findings.find((f) => f.ruleId === 'dead-host:yql');
    expect(yql).toBeDefined();
    expect(yql?.file).toBe('a.js');
    expect(yql?.line).toBe(2);
    expect(yql?.evidence).toBe('query.yahooapis.com/v1/public');
    expect(yql?.severity).toBe('fatal');
    expect(yql?.cure).toContain('Open-Meteo');
    expect(yql?.diedOn).toBe('2019-01-03');
  });
});
