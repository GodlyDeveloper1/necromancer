/**
 * Soul serialisation: canonical `necromancer.soul.json` form.
 *
 * Requirement 3.5: the soul SHALL serialise with sorted keys and a
 * `version: 1` field. Serialisation is pure and deterministic: the same
 * soul always produces byte-identical output, and parsing that output
 * yields a soul deep-equal to the (canonical) input.
 */

import type { Soul, SoulEntry } from '../types.js';

/** Sort a record's keys (returns a new object with keys inserted in sorted order). */
function sortedRecord<T>(record: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const key of Object.keys(record).sort()) {
    // defineProperty, not assignment: a key named "__proto__" must stay data.
    Object.defineProperty(out, key, { value: record[key], enumerable: true, writable: true, configurable: true });
  }
  return out;
}

/** Sorted, de-duplicated copy of a string array. */
function sortedUnique(values: string[]): string[] {
  return [...new Set(values)].sort();
}

/** Entry sort key: name, then file, then kind (stable, total). */
function entryKey(e: SoulEntry): string {
  return `${e.name}\u0000${e.file}\u0000${e.kind}`;
}

/**
 * Canonical form of a soul: every object level has keys in sorted order,
 * every string array (dom classes/ids, payload key lists) is sorted and
 * unique, and entries are sorted by (name, file, kind). Returns a deep
 * copy; the input is never mutated.
 */
export function canonicaliseSoul(soul: Soul): Soul {
  const entries = soul.entries
    .map((entry): SoulEntry => ({
      // Keys in alphabetical order: file, kind, name, options, payloads.
      file: entry.file,
      kind: entry.kind,
      name: entry.name,
      options: sortedRecord(entry.options),
      payloads: sortedRecord(
        Object.fromEntries(
          Object.entries(entry.payloads).map(([k, keys]) => [k, sortedUnique(keys)] as const),
        ),
      ),
    }))
    .sort((a, b) => (entryKey(a) < entryKey(b) ? -1 : entryKey(a) > entryKey(b) ? 1 : 0));

  return {
    // Keys in alphabetical order: dom, entries, version.
    dom: {
      classes: sortedUnique(soul.dom.classes),
      ids: sortedUnique(soul.dom.ids),
    },
    entries,
    version: 1,
  };
}

/**
 * Serialise a soul to its canonical JSON text (`necromancer.soul.json`):
 * 2-space indentation, `version: 1`, keys sorted at every object level,
 * string arrays sorted. Byte-identical across calls for the same soul.
 */
export function serialiseSoul(soul: Soul): string {
  return JSON.stringify(canonicaliseSoul(soul), null, 2);
}

/**
 * Parse `necromancer.soul.json` text back into a Soul. Throws on invalid
 * JSON or a missing/incorrect version; otherwise returns the canonical
 * soul (sorted keys and arrays, `version: 1`).
 */
export function parseSoul(json: string): Soul {
  const raw: unknown = JSON.parse(json);
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('soul file must be a JSON object');
  }
  const version = (raw as { version?: unknown }).version;
  if (version !== 1) {
    throw new Error(`unsupported soul version: ${String(version)}`);
  }
  const dom = (raw as { dom?: unknown }).dom;
  const entries = (raw as { entries?: unknown }).entries;
  const soul: Soul = {
    version: 1,
    entries: Array.isArray(entries) ? (entries as SoulEntry[]) : [],
    dom: {
      classes: Array.isArray((dom as { classes?: unknown } | undefined)?.classes)
        ? ((dom as { classes: string[] }).classes)
        : [],
      ids: Array.isArray((dom as { ids?: unknown } | undefined)?.ids)
        ? ((dom as { ids: string[] }).ids)
        : [],
    },
  };
  return canonicaliseSoul(soul);
}
