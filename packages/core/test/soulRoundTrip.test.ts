/**
 * Property 4 — Soul round-trip (Validates: Requirements 3.5)
 *
 * Property A: parseSoul(serialiseSoul(s)) deep-equals s, for souls already
 *   in canonical form (sorted entries, sorted unique arrays).
 * Property B: serialiseSoul(s) is byte-identical across two calls
 *   (determinism of the canonical form).
 * Property C: the serialised JSON has keys in sorted order at every level,
 *   and serialisation is idempotent:
 *   serialiseSoul(parseSoul(serialiseSoul(s))) === serialiseSoul(s).
 */

import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { Soul, SoulEntry } from '../src/types.js';
import { serialiseSoul, parseSoul } from '../src/soul/serialise.js';

const KINDS = ['jquery-plugin', 'jquery-fn', 'cjs', 'esm', 'global'] as const;

// Soul keys are identifiers (option names, payload object names, class
// names). JS objects hoist integer-like keys ahead of all others, so keys
// like "0" cannot appear in sorted order; exclude them from the input space.
const keyArb = fc
  .string({ minLength: 1, maxLength: 12 })
  .filter((s) => !/^-?\d+$/.test(s) && !s.includes('\u0000'))
  .map((s) => s);

const valueArb = fc.string({ maxLength: 20 });

const optionsArb: fc.Arbitrary<Record<string, string>> = fc
  .uniqueArray(fc.tuple(keyArb, valueArb), {
    minLength: 0,
    maxLength: 5,
    selector: ([k]) => k,
  })
  .map((pairs) => Object.fromEntries(pairs));

const payloadArb: fc.Arbitrary<Record<string, string[]>> = fc
  .uniqueArray(fc.tuple(keyArb, fc.uniqueArray(keyArb, { minLength: 1, maxLength: 10 })), {
    minLength: 0,
    maxLength: 3,
    selector: ([k]) => k,
  })
  .map((pairs) =>
    Object.fromEntries(pairs.map(([k, keys]) => [k, [...keys].sort()] as const)),
  );

const entryArb: fc.Arbitrary<SoulEntry> = fc
  .record({
    kind: fc.constantFrom(...KINDS),
    name: keyArb,
    file: keyArb,
    options: optionsArb,
    payloads: payloadArb,
  })
  .map((e) => ({ ...e, options: Object.fromEntries(Object.entries(e.options).sort()) }));

const soulArb: fc.Arbitrary<Soul> = fc
  .record({
    entries: fc.array(entryArb, { maxLength: 5 }),
    classes: fc.uniqueArray(keyArb, { maxLength: 6 }),
    ids: fc.uniqueArray(keyArb, { maxLength: 6 }),
  })
  // Sort entries/arrays so the generated soul is already canonical.
  .map(({ entries, classes, ids }) => {
    const sorted = entries
      .slice()
      .sort((a, b) => cmp(a, b));
    function cmp(a: SoulEntry, b: SoulEntry): number {
      if (a.name !== b.name) return a.name < b.name ? -1 : 1;
      if (a.file !== b.file) return a.file < b.file ? -1 : 1;
      return a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0;
    }
    return {
      version: 1,
      entries: sorted,
      dom: { classes: [...classes].sort(), ids: [...ids].sort() },
    };
  });

/** Assert that every object level of a parsed value has keys in sorted order. */
function assertKeysSorted(value: unknown, path: string): void {
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertKeysSorted(v, `${path}[${i}]`));
    return;
  }
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value);
    expect(keys, `keys not sorted at ${path}`).toEqual([...keys].sort());
    for (const k of keys) assertKeysSorted((value as Record<string, unknown>)[k], `${path}.${k}`);
  }
}

describe('Property 4 — soul round-trip (Validates: Requirements 3.5)', () => {
  it('A: parseSoul(serialiseSoul(s)) deep-equals s', () => {
    fc.assert(
      fc.property(soulArb, (soul) => {
        expect(parseSoul(serialiseSoul(soul))).toEqual(soul);
      }),
      { numRuns: 200 },
    );
  });

  it('B: serialiseSoul is byte-identical across calls', () => {
    fc.assert(
      fc.property(soulArb, (soul) => {
        expect(serialiseSoul(soul)).toBe(serialiseSoul(soul));
      }),
      { numRuns: 200 },
    );
  });

  it('C: JSON keys are sorted at every level and serialisation is idempotent', () => {
    fc.assert(
      fc.property(soulArb, (soul) => {
        const text = serialiseSoul(soul);
        // Key order: re-serialising a key-sorted parse must be a no-op.
        expect(serialiseSoul(parseSoul(text))).toBe(text);
        // Direct, independent check: every object level in the parsed output
        // has its keys in sorted order.
        assertKeysSorted(JSON.parse(text), '$');
        // version: 1 is present.
        expect(JSON.parse(text).version).toBe(1);
      }),
      { numRuns: 200 },
    );
  });
});
