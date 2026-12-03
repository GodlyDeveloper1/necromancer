import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { Soul, SoulEntry } from '../src/types.js';
import { diffSouls, drift, extractSoul, flattenSoul, fromDisk, statusOf } from '../src/index.js';

const FIXTURE = 'test/fixtures/simpleweather';
const PLUGIN = 'jquery.simpleWeather.js';

describe('drift on the simpleweather fixture', () => {
  it('the untouched dead repo is relapsed (its fatal hosts are still there) but its soul is intact', async () => {
    const repo = await fromDisk(FIXTURE);
    const d = drift(extractSoul(repo), repo);
    expect(d.missing).toEqual([]);
    expect(d.status).toBe('relapsed');
    expect(d.relapses.some((f) => f.ruleId === 'dead-host:yql')).toBe(true);
  });

  it('deleting the weather.city assignment is reported as a missing soul path', async () => {
    const repo = await fromDisk(FIXTURE);
    const stored = extractSoul(repo);
    const src = repo.files.get(PLUGIN)!;
    const broken = src.replace(/^\s*weather\.city = .*$/m, '');
    expect(broken).not.toBe(src);
    const changed = { ...repo, files: new Map(repo.files).set(PLUGIN, broken) };
    expect(drift(stored, changed).missing).toContain('simpleWeather.payload.weather.city');
  });

  it('changing a default value is reported', async () => {
    const repo = await fromDisk(FIXTURE);
    const stored = extractSoul(repo);
    const src = repo.files.get(PLUGIN)!;
    const changed = { ...repo, files: new Map(repo.files).set(PLUGIN, src.replace("unit: 'f'", "unit: 'c'")) };
    const d = drift(stored, changed);
    expect(d.changedDefaults).toContainEqual({ key: 'simpleWeather.options.unit', was: 'f', now: 'c' });
  });
});

describe('statusOf', () => {
  it('relapsed > drifting > alive', () => {
    const f = { ruleId: 'x', severity: 'fatal' as const, title: '', file: 'a', line: 1, evidence: '', cure: '' };
    expect(statusOf({ missing: [], added: [], changedDefaults: [], relapses: [] })).toBe('alive');
    expect(statusOf({ missing: ['a'], added: [], changedDefaults: [], relapses: [] })).toBe('drifting');
    expect(statusOf({ missing: ['a'], added: [], changedDefaults: [], relapses: [f] })).toBe('relapsed');
  });
});

// ---- Property 5 -------------------------------------------------------------
const ident = fc.stringMatching(/^[a-z][a-zA-Z0-9]{0,7}$/);
const entryArb: fc.Arbitrary<SoulEntry> = fc.record({
  kind: fc.constantFrom('jquery-plugin', 'jquery-fn', 'cjs', 'esm', 'global'),
  name: ident,
  file: fc.constant('a.js'),
  options: fc.dictionary(ident, fc.string({ maxLength: 5 }), { maxKeys: 4 }),
  payloads: fc.dictionary(ident, fc.uniqueArray(ident, { minLength: 1, maxLength: 5 }), { maxKeys: 2 }),
});
const soulArb: fc.Arbitrary<Soul> = fc.record({
  version: fc.constant(1 as const),
  entries: fc.uniqueArray(entryArb, { maxLength: 4, selector: (e) => e.name }),
  dom: fc.record({ classes: fc.uniqueArray(ident, { maxLength: 4 }), ids: fc.uniqueArray(ident, { maxLength: 4 }) }),
});

describe('Property 5 — drift identity and single removal (Validates: 5.1, 5.3)', () => {
  it('drift(s, s) is alive with nothing missing, added or changed', () => {
    fc.assert(
      fc.property(soulArb, (s) => {
        const d = diffSouls(s, s);
        expect(d).toEqual({ missing: [], added: [], changedDefaults: [] });
        expect(statusOf({ ...d, relapses: [] })).toBe('alive');
      }),
      { numRuns: 300 },
    );
  });

  it('removing exactly one payload field puts exactly that path in missing', () => {
    fc.assert(
      fc.property(
        soulArb.filter((s) => s.entries.some((e) => Object.values(e.payloads).some((f) => f.length > 0))),
        fc.nat(),
        (s, pick) => {
          const candidates: Array<[number, string, number]> = [];
          s.entries.forEach((e, ei) =>
            Object.keys(e.payloads).sort().forEach((p) => e.payloads[p].forEach((_, fi) => candidates.push([ei, p, fi]))),
          );
          const [ei, p, fi] = candidates[pick % candidates.length];
          const field = s.entries[ei].payloads[p][fi];
          const current: Soul = structuredClone(s);
          current.entries[ei].payloads[p] = current.entries[ei].payloads[p].filter((_, i) => i !== fi);
          const expected = `${s.entries[ei].name}.payload.${p}.${field}`;
          // Only missing if no other path flattens to the same string.
          if (flattenSoul(current).includes(expected)) return;
          expect(diffSouls(s, current).missing).toEqual([expected]);
          expect(statusOf({ ...diffSouls(s, current), relapses: [] })).toBe('drifting');
        },
      ),
      { numRuns: 300 },
    );
  });
});
