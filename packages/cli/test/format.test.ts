import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { exitCode, formatAutopsy, vitalityBar } from '../src/format.js';
import { fromDisk, runAutopsy } from '@necromancer/core';

describe('Property 7 — drift exit codes (Validates: 1.4)', () => {
  it('0 iff alive, 1 iff drifting, 2 iff relapsed', () => {
    fc.assert(
      fc.property(fc.constantFrom('alive', 'drifting', 'relapsed' as const), (status) => {
        const code = exitCode({ status });
        expect(code === 0).toBe(status === 'alive');
        expect(code === 1).toBe(status === 'drifting');
        expect(code === 2).toBe(status === 'relapsed');
      }),
    );
  });
});

describe('vitalityBar', () => {
  it('is always 10 cells', () => {
    fc.assert(fc.property(fc.integer({ min: -50, max: 200 }), (v) => { expect([...vitalityBar(v)].length).toBe(10); }));
  });
});

describe('formatAutopsy', () => {
  it('prints epitaph, glyphs with file:line and the cause of death', async () => {
    const a = runAutopsy(await fromDisk('../core/test/fixtures/simpleweather'));
    const text = formatAutopsy(a);
    expect(text).toContain('Here lies simpleweather');
    expect(text).toMatch(/✝ FATAL.*jquery\.simpleWeather\.js:24/);
    expect(text).toContain('Cause of death: Yahoo YQL');
  });
});
