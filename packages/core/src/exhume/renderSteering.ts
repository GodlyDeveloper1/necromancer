/**
 * Steering, hook, death certificate and soul file renderers
 * (requirements 4.4 and 4.5). Pure and deterministic; the only clock-like
 * value is `meta.lastCommit`, which comes from the repo itself.
 */

import type { Autopsy, Finding, Severity, Soul } from '../types.js';
import { groupFindings } from './group.js';
import { normalise } from './renderRequirements.js';

const GLYPH: Record<Severity, string> = { fatal: '✝', grave: '⚠', haunting: '~' };

function exts(files: string[]): string[] {
  return [...new Set(files.map((f) => (/\.([a-z0-9]+)$/i.exec(f)?.[1] ?? '').toLowerCase()).filter(Boolean))].sort();
}

export function renderProductSteering(autopsy: Autopsy, soul: Soul): string {
  const m = autopsy.meta;
  const lines = [
    '---',
    'inclusion: always',
    '---',
    '',
    `# Product: ${m.name}`,
    '',
    autopsy.epitaph,
    '',
    m.description ? `What it does: ${m.description}` : '',
    m.url ? `Source: ${m.url}` : '',
    '',
    '## Goal of this workspace',
    '',
    'Resurrect the project so it installs, builds, tests and runs on today\'s platform **without breaking the people who used it**. The public contract is recorded in #[[file:necromancer.soul.json]] and summarised in the `soul` steering file.',
    '',
    '## Users to protect',
    '',
    ...soul.entries.map((e) => `- Callers of \`${e.name}\` (${e.kind}, defined in \`${e.file}\`).`),
    soul.entries.length === 0 ? '- No public entry points were detected; treat current observable behaviour as the contract.' : '',
    '',
    'The full diagnosis is in #[[file:NECROMANCER.md]].',
  ];
  return normalise(lines.filter((l, i, a) => !(l === '' && a[i - 1] === '')));
}

export function renderTechSteering(autopsy: Autopsy): string {
  const groups = groupFindings(autopsy.findings);
  const lines = [
    '---',
    'inclusion: always',
    '---',
    '',
    '# Tech rules for the resurrection',
    '',
    '- Node.js 20 LTS, npm, ES modules. No Bower, no Gulp 3, no Grunt, no Ruby/Compass.',
    '- Tests: Vitest + fast-check. Every correctness property in the resurrection design gets a property test.',
    '- HTTPS only. No JSONP. Use `fetch`.',
    '- Keep runtime dependencies minimal; prefer the platform.',
    '',
    '## Banned (each caused or hastened the death)',
    '',
    ...groups.map((g) => `- \`${g.ruleId}\` — ${g.title}. Use instead: ${g.cure}.`),
    groups.length === 0 ? '- Nothing banned: no findings.' : '',
  ];
  return normalise(lines);
}

export function renderStructureSteering(autopsy: Autopsy, files: string[]): string {
  const top = [...new Set(files.map((f) => f.split('/')[0]))].sort();
  const lines = [
    '---',
    'inclusion: always',
    '---',
    '',
    '# Structure',
    '',
    'Top-level entries at time of death:',
    '',
    ...top.map((t) => `- \`${t}\``),
    '',
    `File types: ${exts(files).map((e) => `\`.${e}\``).join(', ') || 'none'}.`,
    '',
    'Keep existing file names for public entry points so script-tag and require() users keep working. New source goes in `src/`, tests in `test/`.',
  ];
  return normalise(lines);
}

export function renderSoulSteering(soul: Soul): string {
  const lines: string[] = [
    '---',
    'inclusion: always',
    '---',
    '',
    '# The soul (legacy public contract)',
    '',
    'These are promises the project made to its users. Do not remove or rename any of them unless a requirement explicitly says so. The soul-drift hook checks them on every save. Source of truth: #[[file:necromancer.soul.json]].',
    '',
  ];
  for (const e of soul.entries) {
    lines.push(`## \`${e.name}\` — ${e.kind} in \`${e.file}\``);
    lines.push('');
    const opts = Object.keys(e.options).sort();
    lines.push(`- Options: ${opts.map((k) => `\`${k}\` = \`${e.options[k]}\``).join(', ') || 'none'}`);
    for (const p of Object.keys(e.payloads).sort()) {
      lines.push(`- Payload \`${p}\`: ${e.payloads[p].map((k) => `\`${k}\``).join(', ')}`);
    }
    lines.push('');
  }
  if (soul.dom.classes.length || soul.dom.ids.length) {
    lines.push(`## DOM`);
    lines.push('');
    lines.push(`- Classes: ${soul.dom.classes.map((c) => `\`.${c}\``).join(', ') || 'none'}`);
    lines.push(`- Ids: ${soul.dom.ids.map((i) => `\`#${i}\``).join(', ') || 'none'}`);
  }
  if (soul.entries.length === 0 && !soul.dom.classes.length && !soul.dom.ids.length) {
    lines.push('No public contract was detected automatically. Describe it here by hand before changing behaviour.');
  }
  return normalise(lines);
}

export const DRIFT_HOOK_PROMPT =
  'Call the necromancer `drift` MCP tool with target set to this workspace root. If status is alive, reply with one line. If drifting or relapsed, list each missing soul path or relapse with file:line and propose the smallest fix that restores the contract. Do not edit files unless asked.';

export function renderDriftHook(): string {
  return `${JSON.stringify(
    {
      version: 'v1',
      hooks: [
        {
          name: 'Soul drift check',
          description: 'Generated by Necromancer: re-checks the legacy public contract (the soul) whenever source changes.',
          trigger: 'FileSave',
          matcher: '\\.(js|mjs|cjs|ts|html)$',
          action: { type: 'agent', prompt: DRIFT_HOOK_PROMPT },
        },
      ],
    },
    null,
    2,
  )}\n`;
}

function findingLine(f: Finding): string {
  return `| ${GLYPH[f.severity]} ${f.severity} | ${f.title} | \`${f.file}:${f.line}\` | \`${f.evidence.replace(/\|/g, '\\|').replace(/`/g, "'")}\` |`;
}

export function renderDeathCertificate(autopsy: Autopsy, soul: Soul): string {
  const c = autopsy.causeOfDeath;
  const filled = Math.round(autopsy.vitality / 10);
  const lines = [
    `# Death certificate: ${autopsy.meta.name}`,
    '',
    `> ${autopsy.epitaph}`,
    '',
    `**Cause of death:** ${c ? `${c.title} (\`${c.ruleId}\`)${c.diedOn ? `, ${c.diedOn}` : ''} — \`${c.file}:${c.line}\`` : 'undetermined'}`,
    '',
    `**Vitality:** \`${'▓'.repeat(filled)}${'░'.repeat(10 - filled)}\` ${autopsy.vitality}/100 — ${autopsy.counts.fatal} fatal, ${autopsy.counts.grave} grave, ${autopsy.counts.haunting} haunting`,
    autopsy.meta.lastCommit ? `\n**Last sign of life:** ${autopsy.meta.lastCommit.slice(0, 10)}` : '',
    '',
    `**Soul:** ${soul.entries.length} entry point(s), ${soul.entries.reduce((n, e) => n + Object.keys(e.options).length, 0)} option(s), ${soul.entries.reduce((n, e) => n + Object.values(e.payloads).reduce((m, p) => m + p.length, 0), 0)} payload field(s) preserved.`,
    '',
    '## Findings',
    '',
    '| Severity | Finding | Where | Evidence |',
    '|---|---|---|---|',
    ...autopsy.findings.map(findingLine),
    autopsy.findings.length === 0 ? '| — | No findings. It may not be dead. | | |' : '',
    '',
    '## Next',
    '',
    'Open this folder in Kiro. The spec is in `.kiro/specs/resurrection/`; run its tasks top to bottom. The `soul-drift` hook will guard the contract while you work.',
    '',
    '_Exhumed by [Necromancer](https://github.com/GodlyDeveloper1/necromancer)._',
  ];
  return normalise(lines);
}
