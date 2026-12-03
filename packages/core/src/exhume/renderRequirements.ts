/**
 * Renderer for `.kiro/specs/resurrection/requirements.md` (requirement 4.1).
 *
 * Pure, synchronous, deterministic: no clock, no randomness, all
 * iteration over maps/records goes through sorted keys.
 */

import type { Autopsy, Soul } from '../types.js';
import { ears } from './ears.js';
import { groupFindings } from './group.js';
import { buildPlan, type ExhumePlan } from './plan.js';

export function renderRequirements(autopsy: Autopsy, soul: Soul): string {
  const plan: ExhumePlan = buildPlan(autopsy, soul);
  const name = autopsy.meta.name;

  const lines: string[] = [];
  lines.push(`# Requirements: ${name} Resurrection`);
  lines.push('');
  lines.push('## Introduction');
  lines.push('');
  lines.push(
    `${autopsy.epitaph} This specification resurrects the project: it removes every cause of death recorded in the autopsy while preserving the legacy public contract (the soul).`,
  );
  lines.push('');
  const cause = autopsy.causeOfDeath;
  lines.push(
    `Cause of death: ${
      cause
        ? `**${cause.title}** (\`${cause.ruleId}\`)${cause.diedOn ? `, the host died on ${cause.diedOn}` : ''}, first seen at \`${cause.file}:${cause.line}\`.`
        : 'no single fatal cause was identified.'
    }`,
  );
  lines.push(
    `Vitality at time of death: ${autopsy.vitality}/100 (${autopsy.counts.fatal} fatal, ${autopsy.counts.grave} grave, ${autopsy.counts.haunting} haunting findings across ${plan.groups.length} distinct rules).`,
  );
  lines.push('');
  lines.push('## Requirements');
  lines.push('');

  const groups = groupFindings(autopsy.findings);
  for (const g of groups) {
    const reqNo = plan.cureReq.get(g.ruleId)!;
    lines.push(`### Requirement ${reqNo} — Cure: ${g.title} (\`${g.ruleId}\`)`);
    lines.push('');
    lines.push(
      `**Severity: ${g.severity}${g.diedOn ? `, died on ${g.diedOn}` : ''}. ${g.evidence.length} occurrence(s) found.**`,
    );
    lines.push('');
    lines.push(
      ears({
        when: `${g.ruleId} still matches any file in the repository`,
        then: `remove it and adopt ${g.cure}`,
      }),
    );
    lines.push('');
    lines.push('**Acceptance criteria:**');
    lines.push('');
    g.evidence.forEach((e, i) => {
      lines.push(
        `${i + 1}. \`${e.file}:${e.line}\` — \`${e.evidence.replace(/`/g, "'")}\` no longer matches \`${g.ruleId}\`.`,
      );
    });
    lines.push('');
  }

  // --- Preserve the soul -------------------------------------------------
  const soulReq = plan.soulReq;
  lines.push(`### Requirement ${soulReq} — Preserve the soul`);
  lines.push('');
  lines.push(
    ears({
      then: 'preserve every legacy public entry point, option, callback payload and DOM hint recorded in `necromancer.soul.json`',
    }),
  );
  lines.push('');
  lines.push('**Acceptance criteria:**');
  lines.push('');
  let ac = 0;
  for (const entry of soul.entries) {
    const optionList =
      Object.keys(entry.options)
        .sort()
        .map((k) => `\`${k}\` (default \`${entry.options[k]}\`)`)
        .join(', ') || 'none';
    ac++;
    lines.push(
      `${ac}. Entry \`${entry.name}\` (${entry.kind}, \`${entry.file}\`) is still callable with options: ${optionList}.`,
    );
    for (const payload of Object.keys(entry.payloads).sort()) {
      ac++;
      lines.push(
        `${ac}. Its \`${payload}\` payload still exposes the fields: ${entry.payloads[payload]
          .map((k) => `\`${k}\``)
          .join(', ')}.`,
      );
    }
  }
  ac++;
  lines.push(
    `${ac}. DOM contract preserved — classes: ${
      soul.dom.classes.map((c) => `\`.${c}\``).join(', ') || 'none'
    }; ids: ${soul.dom.ids.map((i) => `#${i}`).join(', ') || 'none'}.`,
  );
  lines.push('');

  // --- Runs on today's platform ------------------------------------------
  const platformReq = plan.platformReq;
  lines.push(`### Requirement ${platformReq} — Runs on today's platform`);
  lines.push('');
  lines.push('**Acceptance criteria:**');
  lines.push('');
  lines.push(`1. ${ears({ when: 'the package is installed', then: 'require Node.js 20 (LTS) via the `engines` field' })}`);
  lines.push(
    `2. ${ears({ when: 'the code runs in a browser', then: 'support the evergreen browsers (current and previous major of Chrome, Edge, Firefox, Safari)' })}`,
  );
  lines.push(`3. ${ears({ if: 'any network request is made', then: 'use HTTPS only' })}`);
  lines.push('');

  // --- Tests ---------------------------------------------------------------
  const testsReq = plan.testsReq;
  lines.push(`### Requirement ${testsReq} — Tests`);
  lines.push('');
  lines.push('**Acceptance criteria:**');
  lines.push('');
  lines.push(
    `1. ${ears({ then: 'ship a test harness (vitest) with unit tests for every module and property-based tests (fast-check) for every correctness property in the design' })}`,
  );
  lines.push(`2. ${ears({ when: '`npm test` runs', then: 'exit 0 with no skipped or pending tests' })}`);
  lines.push('');

  return normalise(lines);
}

/** Join, collapse 3+ blank lines, guarantee exactly one trailing newline. */
export function normalise(lines: string[]): string {
  const text = lines.join('\n').replace(/\n{3,}/g, '\n\n');
  return text.endsWith('\n') ? text : `${text}\n`;
}
