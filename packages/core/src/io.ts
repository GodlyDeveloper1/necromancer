/** Disk I/O shared by CLI and MCP: write an exhumation, read a stored soul. */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { exhume } from "./exhume/exhume.js";
import { extractSoul } from "./soul/extract.js";
import { parseSoul } from "./soul/serialise.js";
import { planWrites } from "./exhume/exhume.js";
import { runAutopsy } from "./autopsy/runAutopsy.js";
import type { Soul, VirtualRepo } from "./types.js";

export interface WriteResult {
  outDir: string;
  written: string[];
  skipped: string[];
  sourceWritten: number;
}

/**
 * Write the exhumation into `outDir`. When `includeSource` is set (GitHub
 * targets), the downloaded source is written first so the user gets a
 * runnable, spec-ready copy.
 */
export function writeExhumation(repo: VirtualRepo, outDir: string, opts: { force?: boolean; includeSource?: boolean } = {}): WriteResult {
  let sourceWritten = 0;
  if (opts.includeSource) {
    for (const [path, content] of [...repo.files.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
      const dest = join(outDir, path);
      if (existsSync(dest) && !opts.force) continue;
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, content);
      sourceWritten++;
    }
  }
  const autopsy = runAutopsy(repo);
  const files = exhume(autopsy, extractSoul(repo), [...repo.files.keys()]);
  const existing = [...files.keys()].filter((p) => existsSync(join(outDir, p)));
  const plan = planWrites(files, existing, { force: opts.force });
  for (const p of plan.write) {
    const dest = join(outDir, p);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, files.get(p)!);
  }
  return { outDir, written: plan.write, skipped: plan.skip, sourceWritten };
}

export function readStoredSoul(root: string): Soul {
  const p = join(root, 'necromancer.soul.json');
  if (!existsSync(p)) {
    throw new Error(`No necromancer.soul.json in ${root}. Run \`exhume\` on this folder first.`);
  }
  return parseSoul(readFileSync(p, 'utf8'));
}
