/**
 * Shared helpers for the CLI and MCP server: resolve a target (path or
 * GitHub URL) and explain a single file.
 */

import { resolve } from 'node:path';
import type { Finding, SoulEntry, VirtualRepo } from './types.js';
import { fromDisk } from './repo/fromDisk.js';
import { fromGitHub } from './repo/fromGitHub.js';
import { runAutopsy } from './autopsy/runAutopsy.js';
import { extractSoul } from './soul/extract.js';

export function isGitHubUrl(target: string): boolean {
  return /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+/.test(target.trim());
}

/** Local path → fromDisk, `https://github.com/...` → fromGitHub. */
export async function resolveTarget(target: string): Promise<VirtualRepo> {
  const t = target.trim();
  return isGitHubUrl(t) ? fromGitHub(t) : fromDisk(resolve(t));
}

export interface Explanation {
  file: string;
  exists: boolean;
  lines: number;
  findings: Finding[];
  soulEntries: SoulEntry[];
  curePlan: Array<{ ruleId: string; title: string; cure: string; lines: number[] }>;
}

/** Everything Necromancer knows about one file of a repo. */
export function explainFile(repo: VirtualRepo, file: string): Explanation {
  const path = file.replace(/^\.\//, '');
  const content = repo.files.get(path);
  const findings = runAutopsy(repo).findings.filter((f) => f.file === path);
  const soulEntries = extractSoul(repo).entries.filter((e) => e.file === path);
  const plan = new Map<string, { ruleId: string; title: string; cure: string; lines: number[] }>();
  for (const f of findings) {
    const p = plan.get(f.ruleId) ?? { ruleId: f.ruleId, title: f.title, cure: f.cure, lines: [] };
    p.lines.push(f.line);
    plan.set(f.ruleId, p);
  }
  return {
    file: path,
    exists: content !== undefined,
    lines: content === undefined ? 0 : content.split('\n').length,
    findings,
    soulEntries,
    curePlan: [...plan.values()].sort((a, b) => (a.ruleId < b.ruleId ? -1 : 1)),
  };
}
