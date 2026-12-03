/**
 * Cross-file numbering plan: the requirements, design and tasks
 * renderers must agree on requirement numbers, so the numbers are
 * derived once, deterministically, from the grouped findings and the
 * soul.
 *
 * Requirement order (design, requirement 4.1):
 *   1..K     one EARS requirement per finding group (ruleId), ordered
 *            fatal → grave → haunting, ruleId within severity
 *   K+1      Preserve the soul
 *   K+2      Runs on today's platform
 *   K+3      Tests
 */

import type { Autopsy, Soul } from '../types.js';
import { groupFindings, type RuleGroup } from './group.js';

export interface ExhumePlan {
  groups: RuleGroup[];
  /** requirement number per ruleId (1-based) */
  cureReq: Map<string, number>;
  soulReq: number;
  platformReq: number;
  testsReq: number;
}

export function buildPlan(autopsy: Autopsy, soul: Soul): ExhumePlan {
  const groups = groupFindings(autopsy.findings);
  const cureReq = new Map<string, number>();
  let n = 0;
  for (const g of groups) cureReq.set(g.ruleId, ++n);
  return {
    groups,
    cureReq,
    soulReq: n + 1,
    platformReq: n + 2,
    testsReq: n + 3,
  };
}

/** A deterministic, short label for a soul entry (used by several files). */
export function entryLabel(name: string, kind: string): string {
  return `${name} (${kind})`;
}

/** Does any soul payload contain a key matching the predicate? */
export function anyPayloadKey(soul: Soul, pred: (key: string) => boolean): boolean {
  for (const entry of soul.entries) {
    for (const payload of Object.keys(entry.payloads).sort()) {
      for (const key of entry.payloads[payload]) {
        if (pred(key)) return true;
      }
    }
  }
  return false;
}
