/**
 * Task 4.2 — soul extraction: entry points, options, payload shapes and
 * DOM hints, verified against the simpleweather and alive-esm fixtures.
 *
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { extractSoul } from '../src/soul/extract.js';
import type { VirtualRepo } from '../src/types.js';

const SIMPLEWEATHER_DIR = join(__dirname, 'fixtures', 'simpleweather');
const ALIVE_ESM_DIR = join(__dirname, 'fixtures', 'alive-esm');

function walkFiles(dir: string, base = ''): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = base ? `${base}/${name.name}` : name.name;
    if (name.isDirectory()) out.push(...walkFiles(join(dir, name.name), rel));
    else out.push(rel);
  }
  return out;
}

function fixtureRepo(dir: string): VirtualRepo {
  const files = new Map<string, string>();
  for (const rel of walkFiles(dir)) {
    files.set(rel, readFileSync(join(dir, rel), 'utf8'));
  }
  return { files, meta: { name: 'fixture', warnings: [] } };
}

const soul = extractSoul(fixtureRepo(SIMPLEWEATHER_DIR));
const plugin = soul.entries.find((e) => e.kind === 'jquery-plugin' && e.name === 'simpleWeather');

describe('simpleweather soul (3.1, 3.2)', () => {
  it('detects the jQuery plugin entry point (3.1)', () => {
    expect(plugin).toBeDefined();
    expect(plugin!.file).toBe('jquery.simpleWeather.js');
    expect(plugin!.kind).toBe('jquery-plugin');
  });

  it('captures the options with serialised literal defaults (3.2)', () => {
    expect(plugin!.options).toEqual({
      error: 'function',
      location: '',
      success: 'function',
      unit: 'f',
      woeid: '',
    });
  });
});

describe('simpleweather payload shapes (3.3)', () => {
  it('captures the weather payload passed to the success callback', () => {
    expect(plugin!.payloads.weather).toBeDefined();
    const weather = plugin!.payloads.weather!;
    // Top-level fields
    for (const key of [
      'city',
      'country',
      'forecast',
      'heatindex',
      'high',
      'humidity',
      'image',
      'link',
      'low',
      'pressure',
      'region',
      'rising',
      'sunrise',
      'sunset',
      'temp',
      'text',
      'thumbnail',
      'title',
      'updated',
    ]) {
      expect(weather).toContain(key);
    }
    // One level of nested keys
    for (const key of [
      'alt.high',
      'alt.low',
      'alt.temp',
      'alt.unit',
      'units.distance',
      'units.pressure',
      'units.speed',
      'units.temp',
      'wind.chill',
      'wind.direction',
      'wind.speed',
    ]) {
      expect(weather).toContain(key);
    }
    // Object-literal props are represented by their nested keys only
    expect(weather).not.toContain('units');
    expect(weather).not.toContain('wind');
    expect(weather).not.toContain('alt');
    // Keys are sorted
    expect(weather).toEqual([...weather].sort());
  });

  it('does not promote the forecast loop var (fewer than 5 assignments)', () => {
    expect(plugin!.payloads.forecast).toBeUndefined();
  });
});

describe('DOM hints (3.4)', () => {
  it('collects classes and ids from jQuery/CSS selectors', () => {
    const repo: VirtualRepo = {
      files: new Map([
        [
          'app.js',
          [
            "$(function() {",
            "  $('#weather').html('x');",
            "  $('#main, #footer').addClass('hot cold');",
            "  document.querySelector('.row-fluid .span12');",
            "  $('#x').toggleClass('on');",
            "  $('#y').hasClass('active');",
            "});",
          ].join('\n'),
        ],
      ]),
      meta: { name: 't', warnings: [] },
    };
    const s = extractSoul(repo);
    expect(s.dom.ids).toEqual(['footer', 'main', 'weather', 'x', 'y']);
    expect(s.dom.classes).toEqual(['active', 'cold', 'hot', 'on', 'row-fluid', 'span12']);
  });
});

describe('alive-esm soul (3.1)', () => {
  it('detects the exported functions and constants, with no payloads', () => {
    const s = extractSoul(fixtureRepo(ALIVE_ESM_DIR));
    const names = s.entries.filter((e) => e.kind === 'esm').map((e) => e.name);
    expect(names).toContain('DEFAULT_UNIT');
    expect(names).toContain('fetchWeather');
    expect(names).toContain('formatTemperature');
    for (const e of s.entries) {
      expect(Object.keys(e.payloads)).toHaveLength(0);
    }
  });
});

describe('soul extraction properties', () => {
  it('extractSoul is deterministic: same repo, deep-equal soul (Validates: 3.1)', () => {
    const contentArb = fc.string({
      minLength: 0,
      maxLength: 400,
      unit: fc.constantFrom(
        'a', 'b', '.', '(', ')', '{', '}', '$', '#', '\n', "'", '"',
        '=', ';', '/', '*', ' ', 'function', 'export', 'window', 'weather'
      ),
    });
    const repoArb: fc.Arbitrary<VirtualRepo> = fc
      .array(contentArb, { minLength: 1, maxLength: 3 })
      .map((parts) => ({
        files: new Map([['src.js', parts.join('\n')]]),
        meta: { name: 'x', warnings: [] },
      }));
    fc.assert(
      fc.property(repoArb, (repo) => {
        expect(extractSoul(repo)).toEqual(extractSoul(cloneRepo(repo)));
      }),
      { numRuns: 25 }
    );
  });

  it('entries are deduped and sorted by (kind, name, file) (Validates: 3.1)', () => {
    const kinds = fc.constantFrom(
      ['jquery-plugin', 'zeta'],
      ['jquery-fn', 'alpha'],
      ['cjs', 'beta'],
      ['esm', 'beta']
    );
    fc.assert(
      fc.property(fc.array(kinds, { maxLength: 5 }), (spec) => {
        const repo: VirtualRepo = {
          files: new Map([
            [
              'm.js',
              spec
                .map(([kind, name]) =>
                  kind === 'jquery-plugin'
                    ? `(function($){$.extend({ ${name}: function(options){} });})(jQuery);`
                    : kind === 'jquery-fn'
                      ? `$.fn.${name} = function(){};`
                      : kind === 'cjs'
                        ? `module.exports = ${name};`
                        : `export const ${name} = 1;`
                )
                .join('\n'),
            ],
          ]),
          meta: { name: 'x', warnings: [] },
        };
        const s = extractSoul(repo);
        const key = (e: { kind: string; name: string }) => `${e.kind}|${e.name}`;
        const keys = s.entries.map(key);
        expect(new Set(keys).size).toBe(keys.length);
        expect(s.entries.map((e) => `${e.kind}${e.name}${e.file}`)).toEqual(
          [...s.entries]
            .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name) || a.file.localeCompare(b.file))
            .map((e) => `${e.kind}${e.name}${e.file}`)
        );
      }),
      { numRuns: 25 }
    );
  });

  function cloneRepo(repo: VirtualRepo): VirtualRepo {
    return {
      files: new Map([...repo.files.entries()].map(([k, v]) => [k, v])),
      meta: { ...repo.meta, warnings: [...repo.meta.warnings] },
    };
  }
});

describe('payloads built by a helper (refactor is not drift)', () => {
  it('follows options.success(buildX(...)) into a same-file helper that returns the payload', () => {
    const src = `
(function($){
  function buildWeather(d) {
    var weather = {};
    weather.temp = d.t; weather.city = d.c; weather.high = d.h; weather.low = d.l; weather.code = d.k;
    weather.wind = {speed: d.s, direction: d.dir};
    return weather;
  }
  $.extend({
    simpleWeather: function(options){
      options = $.extend({ location: '', unit: 'f', success: function(w){}, error: function(m){} }, options);
      fetch('x').then(function(d){ options.success(buildWeather(d)); });
    }
  });
})(jQuery);`;
    const soul = extractSoul({ files: new Map([['p.js', src]]), meta: { name: 'p', warnings: [] } });
    expect(soul.entries[0].payloads.weather).toEqual(['city', 'code', 'high', 'low', 'temp', 'wind.direction', 'wind.speed']);
  });
});
