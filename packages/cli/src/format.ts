/** Pure formatting helpers for the `necro` CLI (testable without a terminal). */

import pc from 'picocolors';
import type { Autopsy, Drift, Severity } from '@necromancer/core';

export const GLYPH: Record<Severity, string> = { fatal: '✝', grave: '⚠', haunting: '~' };
const LABEL: Record<Severity, string> = { fatal: 'FATAL', grave: 'GRAVE', haunting: 'HAUNT' };
const COLOUR: Record<Severity, (s: string) => string> = { fatal: pc.red, grave: pc.yellow, haunting: pc.blue };

export function vitalityBar(v: number): string {
  const filled = Math.max(0, Math.min(10, Math.round(v / 10)));
  return `${'▓'.repeat(filled)}${'░'.repeat(10 - filled)}`;
}

export function formatAutopsy(a: Autopsy): string {
  const out: string[] = [];
  out.push(pc.bold(a.epitaph));
  out.push(`Vitality  ${vitalityBar(a.vitality)}  ${a.vitality}/100`);
  out.push('');
  const width = Math.min(48, Math.max(10, ...a.findings.map((f) => f.title.length)));
  for (const sev of ['fatal', 'grave', 'haunting'] as const) {
    for (const f of a.findings.filter((x) => x.severity === sev)) {
      out.push(`${COLOUR[sev](`${GLYPH[sev]} ${LABEL[sev]}`)}  ${f.title.padEnd(width).slice(0, width)}  ${pc.dim(`${f.file}:${f.line}`)}`);
    }
  }
  if (a.findings.length === 0) out.push(pc.green('✦ No findings. It may not be dead.'));
  out.push('');
  const c = a.causeOfDeath;
  out.push(c ? `Cause of death: ${pc.bold(c.title)}${c.diedOn ? ` (${c.diedOn})` : ''}` : 'Cause of death: undetermined');
  return out.join('\n');
}

/** Exit codes: 0 alive, 1 drifting, 2 relapsed (requirement 1.4). */
export function exitCode(d: Pick<Drift, 'status'>): 0 | 1 | 2 {
  return d.status === 'alive' ? 0 : d.status === 'drifting' ? 1 : 2;
}

export function formatDrift(d: Drift): string {
  const out: string[] = [];
  const head = d.status === 'alive' ? pc.green('✦ alive') : d.status === 'drifting' ? pc.yellow('⚠ drifting') : pc.red('✝ relapsed');
  out.push(`Soul status: ${head}`);
  for (const m of d.missing) out.push(`  ${pc.red('−')} ${m}`);
  for (const c of d.changedDefaults) out.push(`  ${pc.yellow('≠')} ${c.key}: ${c.was} → ${c.now}`);
  for (const r of d.relapses) out.push(`  ${pc.red('✝')} ${r.title}  ${pc.dim(`${r.file}:${r.line}`)}`);
  if (d.added.length) out.push(pc.dim(`  + ${d.added.length} new contract path(s)`));
  return out.join('\n');
}
