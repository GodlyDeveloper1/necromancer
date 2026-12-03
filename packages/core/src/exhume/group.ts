/**
 * Finding grouping shared by the requirement, design and task renderers.
 *
 * Findings are grouped by ruleId; groups are ordered fatal → grave →
 * haunting, then ruleId; evidence within a group is sorted by
 * (file, line). All iteration is explicitly sorted (convention 5).
 */

import type { Finding, Severity } from '../types.js';

export interface EvidenceLine {
  file: string;
  line: number;
  evidence: string;
}

export interface RuleGroup {
  ruleId: string;
  severity: Severity;
  title: string;
  cure: string;
  diedOn?: string;
  evidence: EvidenceLine[];
}

const SEVERITY_RANK: Record<Severity, number> = { fatal: 0, grave: 1, haunting: 2 };

/** Group findings by ruleId, ordered (severity rank, ruleId), evidence sorted. */
export function groupFindings(findings: Finding[]): RuleGroup[] {
  const groups = new Map<string, RuleGroup>();
  for (const f of findings) {
    let g = groups.get(f.ruleId);
    if (g === undefined) {
      g = {
        ruleId: f.ruleId,
        severity: f.severity,
        title: f.title,
        cure: f.cure,
        ...(f.diedOn !== undefined ? { diedOn: f.diedOn } : {}),
        evidence: [],
      };
      groups.set(f.ruleId, g);
    }
    g.evidence.push({ file: f.file, line: f.line, evidence: f.evidence });
  }
  const list = [...groups.values()].sort(
    (a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0),
  );
  for (const g of list) {
    g.evidence.sort(
      (a, b) =>
        (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) || a.line - b.line,
    );
  }
  return list;
}

/** Number of distinct rules present per severity. */
export function rulesPerSeverity(groups: RuleGroup[]): Record<Severity, number> {
  const counts: Record<Severity, number> = { fatal: 0, grave: 0, haunting: 0 };
  for (const g of groups) counts[g.severity]++;
  return counts;
}
