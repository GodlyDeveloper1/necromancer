/**
 * The autopsy: run every grimoire rule over a VirtualRepo and derive
 * the structured diagnosis (findings, cause of death, vitality, counts,
 * epitaph).
 *
 * Pure and deterministic (design conventions 2, 5, 7): no clock, no
 * randomness, no Map iteration without sorted keys.
 */

import type { Autopsy, Finding, RepoMeta, Rule, Severity, VirtualRepo } from '../types.js';
import { grimoireRules } from '../grimoire/rules.js';

const SEVERITY_RANK: Record<Severity, number> = { fatal: 0, grave: 1, haunting: 2 };
const CHARGE: Record<Severity, number> = { fatal: 25, grave: 10, haunting: 3 };
const NO_DATE = '9999-12-31';

/** Rule table index of a ruleId (normative tie-break). */
function tableIndex(ruleId: string): number {
  const i = grimoireRules.findIndex((r) => r.id === ruleId);
  return i === -1 ? Number.MAX_SAFE_INTEGER : i;
}

/** Sort findings: severity rank, then ruleId, then file, then line (convention 5). */
export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    const s = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (s !== 0) return s;
    if (a.ruleId !== b.ruleId) return a.ruleId < b.ruleId ? -1 : 1;
    if (a.file !== b.file) return a.file < b.file ? -1 : 1;
    return a.line - b.line;
  });
}

/** All findings produced by one rule over a repo (files iterated in sorted order). */
/**
 * Files Necromancer writes itself. They quote dead hosts as evidence, so they
 * must never count as findings (otherwise an exhumed repo can never be alive).
 */
export function isNecromancerArtifact(path: string): boolean {
  return path.startsWith('.kiro/') || path === 'NECROMANCER.md' || path === 'necromancer.soul.json';
}

function runRule(rule: Rule, repo: VirtualRepo): Finding[] {
  const findings: Finding[] = [];
  for (const path of [...repo.files.keys()].sort()) {
    if (isNecromancerArtifact(path)) continue;
    if (!rule.appliesTo.test(path)) continue;
    const content = repo.files.get(path);
    if (content === undefined) continue;
    for (const hit of rule.match(content, path)) {
      findings.push({
        ruleId: rule.id,
        severity: rule.severity,
        title: rule.title,
        file: path,
        line: hit.line,
        evidence: hit.evidence,
        cure: rule.cure,
        ...(rule.diedOn !== undefined ? { diedOn: rule.diedOn } : {}),
      });
    }
  }
  return findings;
}

/** First sentence of a prose text: up to and including the first '.', else the whole text. */
function firstSentence(text: string): string {
  const trimmed = text.trim();
  if (trimmed === '') return '';
  const dot = trimmed.indexOf('.');
  return dot === -1 ? trimmed : trimmed.slice(0, dot + 1);
}

function readmeSentence(repo: VirtualRepo): string {
  const readmeKey = [...repo.files.keys()]
    .sort()
    .find((p) => /^readme(\.md|\.txt|)$/i.test(p.split('/').pop() ?? p));
  if (readmeKey === undefined) return '';
  const lines = (repo.files.get(readmeKey) ?? '').split('\n');
  for (const line of lines) {
    const t = line.trim();
    if (t === '') continue;
    if (t.startsWith('#')) continue; // heading
    if (t.includes('[![')) continue; // badge-only line
    return firstSentence(t);
  }
  return '';
}

/** The epitaph text (description), preferring package.json, then meta, then README. */
function describe(repo: VirtualRepo, meta: RepoMeta): string {
  const pkg = [...repo.files.keys()].sort().find((p) => p === 'package.json');
  const pkgDescription = pkg ? parsePkgDescription(repo.files.get(pkg) ?? '') : '';
  const candidates = [pkgDescription, meta.description ?? '', readmeSentence(repo)];
  for (const c of candidates) if (c.trim() !== '') return firstSentence(c);
  return '';
}

function parsePkgDescription(content: string): string {
  try {
    const parsed = JSON.parse(content) as { description?: unknown };
    return typeof parsed.description === 'string' ? parsed.description : '';
  } catch {
    return '';
  }
}

/** Build the epitaph per convention 7. */
export function buildEpitaph(repo: VirtualRepo): string {
  const meta = repo.meta;
  let epitaph = `Here lies ${meta.name}.`;
  if (meta.firstCommit !== undefined && meta.lastCommit !== undefined) {
    epitaph += ` ${meta.firstCommit.slice(0, 4)}–${meta.lastCommit.slice(0, 4)}.`;
  }
  const description = describe(repo, meta);
  if (description !== '') epitaph += ` ${description}`;
  return epitaph;
}

/** Vitality: 100 minus one charge per DISTINCT ruleId, floored at 0 (convention 2). */
export function computeVitality(findings: Finding[]): number {
  const charged = new Map<string, number>();
  for (const f of findings) {
    if (!charged.has(f.ruleId)) charged.set(f.ruleId, CHARGE[f.severity]);
  }
  let vitality = 100;
  for (const cost of charged.values()) vitality -= cost;
  return Math.max(0, vitality);
}

/** Cause of death: earliest diedOn, then rule table order, then file, then line. */
export function deriveCauseOfDeath(findings: Finding[]): Finding | null {
  const fatal = findings
    .filter((f) => f.severity === 'fatal')
    .sort(
      (a, b) =>
        (a.diedOn ?? NO_DATE).localeCompare(b.diedOn ?? NO_DATE) ||
        tableIndex(a.ruleId) - tableIndex(b.ruleId) ||
        (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) ||
        a.line - b.line,
    );
  return fatal[0] ?? null;
}

/** Run the full autopsy over a VirtualRepo. */
export function runAutopsy(repo: VirtualRepo): Autopsy {
  const all: Finding[] = [];
  for (const rule of grimoireRules) {
    all.push(...runRule(rule, repo));
  }
  const findings = sortFindings(all);

  const counts: Record<Severity, number> = { fatal: 0, grave: 0, haunting: 0 };
  for (const f of findings) counts[f.severity]++;

  return {
    meta: repo.meta,
    findings,
    causeOfDeath: deriveCauseOfDeath(findings),
    vitality: computeVitality(findings),
    epitaph: buildEpitaph(repo),
    counts,
  };
}
