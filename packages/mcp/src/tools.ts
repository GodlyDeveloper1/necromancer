/**
 * Tool handlers, separated from the transport so they can be tested
 * directly (Property 8: invalid input never throws).
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import {
  drift,
  explainFile,
  isGitHubUrl,
  readStoredSoul,
  resolveTarget,
  runAutopsy,
  writeExhumation,
} from '@necromancer/core';

export interface ToolResult {
  [key: string]: unknown;
  content: Array<{ type: 'text'; text: string }>;
  isError?: boolean;
}

const ok = (summary: string, data: unknown): ToolResult => ({
  content: [
    { type: 'text', text: summary },
    { type: 'text', text: JSON.stringify(data, null, 2) },
  ],
});
const fail = (message: string): ToolResult => ({ content: [{ type: 'text', text: message }], isError: true });

export const schemas = {
  autopsy: z.object({ target: z.string().min(1) }),
  exhume: z.object({ target: z.string().min(1), outDir: z.string().min(1).optional(), force: z.boolean().optional() }),
  explain: z.object({ target: z.string().min(1), file: z.string().min(1) }),
  drift: z.object({ target: z.string().min(1) }),
};

export const descriptions = {
  autopsy:
    'Diagnose why a repository no longer runs. Call this FIRST when the user opens an old, broken, abandoned or undocumented repo, or asks why something is dead. target = the absolute path of the workspace folder (preferred) or a https://github.com/<owner>/<repo> URL. Returns cause of death, vitality 0-100 and every finding with file:line evidence and a cure.',
  exhume:
    'Turn a dead repository into a spec-driven Kiro project: writes .kiro/specs/resurrection/{requirements,design,tasks}.md, steering (including soul.md, the legacy public contract), a soul-drift hook, NECROMANCER.md and necromancer.soul.json. Call after autopsy when the user wants to revive or modernise the repo. Never overwrites existing files unless force is true. For GitHub URLs, outDir is required and the source is downloaded there too.',
  explain:
    'Explain one legacy file: its findings, the public entry points (soul) defined in it, and the cure plan per finding. Use when the user asks what a file does or how to fix it, before editing it.',
  drift:
    'Check whether the code still honours its legacy contract (necromancer.soul.json) and has not relapsed into a dead dependency. Returns status alive | drifting | relapsed with missing contract paths, changed defaults and relapses. Call after edits during a resurrection.',
};

function localRoot(target: string): string | null {
  if (isGitHubUrl(target)) return null;
  const p = resolve(target);
  return existsSync(p) ? p : null;
}

async function guard(name: keyof typeof schemas, raw: unknown, run: (input: any) => Promise<ToolResult>): Promise<ToolResult> {
  const parsed = schemas[name].safeParse(raw);
  if (!parsed.success) {
    return fail(`Invalid input for ${name}: ${parsed.error.issues.map((i) => `${i.path.join('.') || 'input'} ${i.message}`).join('; ')}`);
  }
  const t = (parsed.data as { target: string }).target;
  if (!isGitHubUrl(t) && localRoot(t) === null) {
    return fail(`Target not found: ${t}. Pass the workspace path (for example ".") or a https://github.com/<owner>/<repo> URL.`);
  }
  try {
    return await run(parsed.data);
  } catch (err) {
    return fail(`${name} failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export function autopsyTool(raw: unknown): Promise<ToolResult> {
  return guard('autopsy', raw, async ({ target }) => {
    const a = runAutopsy(await resolveTarget(target));
    const c = a.causeOfDeath;
    return ok(
      `${a.epitaph}\nVitality ${a.vitality}/100 — ${a.counts.fatal} fatal, ${a.counts.grave} grave, ${a.counts.haunting} haunting.\nCause of death: ${c ? `${c.title} at ${c.file}:${c.line}` : 'undetermined'}.\nNext: call exhume to write the Kiro spec for its resurrection.`,
      a,
    );
  });
}

export function exhumeTool(raw: unknown): Promise<ToolResult> {
  return guard('exhume', raw, async ({ target, outDir, force }) => {
    const remote = isGitHubUrl(target);
    if (remote && !outDir) return fail('exhume on a GitHub URL needs outDir (the folder to download the source and write the spec into).');
    const dir = resolve(outDir ?? target);
    const r = writeExhumation(await resolveTarget(target), dir, { force, includeSource: remote });
    return ok(
      `Exhumed into ${dir}: wrote ${r.written.length} file(s)${r.skipped.length ? `, skipped ${r.skipped.length} existing (use force)` : ''}${r.sourceWritten ? `, plus ${r.sourceWritten} source file(s)` : ''}. Open .kiro/specs/resurrection/tasks.md and run the tasks in order.`,
      r,
    );
  });
}

export function explainTool(raw: unknown): Promise<ToolResult> {
  return guard('explain', raw, async ({ target, file }) => {
    const e = explainFile(await resolveTarget(target), file);
    if (!e.exists) return fail(`File not found in ${target}: ${file}`);
    return ok(
      `${e.file} (${e.lines} lines): ${e.findings.length} finding(s), ${e.soulEntries.length} public entry point(s). ${e.curePlan.map((p) => `${p.ruleId} → ${p.cure} (lines ${p.lines.join(', ')})`).join('; ') || 'Nothing dead here.'}`,
      e,
    );
  });
}

export function driftTool(raw: unknown): Promise<ToolResult> {
  return guard('drift', raw, async ({ target }) => {
    const root = localRoot(target);
    if (root === null) return fail('drift needs a local workspace path that contains necromancer.soul.json.');
    let stored;
    try {
      stored = readStoredSoul(root);
    } catch {
      return fail(`No necromancer.soul.json in ${root}. Call exhume on this workspace first.`);
    }
    const d = drift(stored, await resolveTarget(root));
    const line =
      d.status === 'alive'
        ? 'Soul intact. It lives.'
        : `Status ${d.status}: ${d.missing.length} missing contract path(s), ${d.changedDefaults.length} changed default(s), ${d.relapses.length} relapse(s).`;
    return ok(line, d);
  });
}
