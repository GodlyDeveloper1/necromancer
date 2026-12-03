/**
 * Drift detection (requirement 5): compare a stored soul with the current
 * repository and re-run fatal rules to catch relapses.
 */

import type { Drift, Finding, Soul, VirtualRepo } from '../types.js';
import { grimoireRules } from '../grimoire/rules.js';
import { runAutopsy } from '../autopsy/runAutopsy.js';
import { extractSoul } from '../soul/extract.js';

/**
 * Flatten a soul into sorted path strings:
 * `<entry>.options.<key>`, `<entry>.payload.<obj>.<field>`, `dom.class.<c>`, `dom.id.<i>`.
 * Entries are identified by name only, so moving a function to another file is not drift.
 */
export function flattenSoul(soul: Soul): string[] {
  const out = new Set<string>();
  for (const e of soul.entries) {
    out.add(`${e.name}`);
    for (const k of Object.keys(e.options)) out.add(`${e.name}.options.${k}`);
    for (const [p, fields] of Object.entries(e.payloads)) {
      for (const f of fields) out.add(`${e.name}.payload.${p}.${f}`);
    }
  }
  for (const c of soul.dom.classes) out.add(`dom.class.${c}`);
  for (const i of soul.dom.ids) out.add(`dom.id.${i}`);
  return [...out].sort();
}

function defaults(soul: Soul): Map<string, string> {
  const m = new Map<string, string>();
  for (const e of soul.entries) {
    for (const [k, v] of Object.entries(e.options)) m.set(`${e.name}.options.${k}`, v);
  }
  return m;
}

/** Pure drift between two souls (no relapse check). */
export function diffSouls(stored: Soul, current: Soul): Omit<Drift, 'relapses' | 'status'> {
  const was = new Set(flattenSoul(stored));
  const now = new Set(flattenSoul(current));
  const missing = [...was].filter((p) => !now.has(p)).sort();
  const added = [...now].filter((p) => !was.has(p)).sort();
  const dWas = defaults(stored);
  const dNow = defaults(current);
  const changedDefaults = [...dWas.keys()]
    .filter((k) => dNow.has(k) && dNow.get(k) !== dWas.get(k))
    .sort()
    .map((key) => ({ key, was: dWas.get(key)!, now: dNow.get(key)! }));
  return { missing, added, changedDefaults };
}

/** Fatal findings in the current repo (a relapse into a known cause of death). */
export function relapses(repo: VirtualRepo): Finding[] {
  const fatalIds = new Set(grimoireRules.filter((r) => r.severity === 'fatal').map((r) => r.id));
  return runAutopsy(repo).findings.filter((f) => fatalIds.has(f.ruleId));
}

export function statusOf(d: Omit<Drift, 'status'>): Drift['status'] {
  if (d.relapses.length > 0) return 'relapsed';
  if (d.missing.length > 0 || d.changedDefaults.length > 0) return 'drifting';
  return 'alive';
}

/** Compare the stored soul with the repo as it is now. */
export function drift(stored: Soul, repo: VirtualRepo): Drift {
  const base = { ...diffSouls(stored, extractSoul(repo)), relapses: relapses(repo) };
  return { status: statusOf(base), ...base };
}
