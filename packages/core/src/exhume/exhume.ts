/**
 * exhume(): the full set of files Necromancer writes into a target repo
 * (requirements 4.1–4.7). Returns a FileMap; writing is the caller's job.
 */

import type { Autopsy, FileMap, Soul } from '../types.js';
import { serialiseSoul } from '../soul/serialise.js';
import { renderDesign } from './renderDesign.js';
import { renderRequirements } from './renderRequirements.js';
import { renderTasks } from './renderTasks.js';
import {
  renderDeathCertificate,
  renderDriftHook,
  renderProductSteering,
  renderSoulSteering,
  renderStructureSteering,
  renderTechSteering,
} from './renderSteering.js';

export const EXHUME_PATHS = {
  requirements: '.kiro/specs/resurrection/requirements.md',
  design: '.kiro/specs/resurrection/design.md',
  tasks: '.kiro/specs/resurrection/tasks.md',
  product: '.kiro/steering/product.md',
  tech: '.kiro/steering/tech.md',
  structure: '.kiro/steering/structure.md',
  soulSteering: '.kiro/steering/soul.md',
  hook: '.kiro/hooks/soul-drift.json',
  certificate: 'NECROMANCER.md',
  soul: 'necromancer.soul.json',
} as const;

/**
 * Render every exhumation file. `files` is the list of repo paths (used by
 * the structure steering); pass `[...repo.files.keys()]`.
 */
export function exhume(autopsy: Autopsy, soul: Soul, files: string[] = []): FileMap {
  const out: FileMap = new Map();
  const sortedFiles = [...files].sort();
  out.set(EXHUME_PATHS.certificate, renderDeathCertificate(autopsy, soul));
  out.set(EXHUME_PATHS.hook, renderDriftHook());
  out.set(EXHUME_PATHS.design, renderDesign(autopsy, soul));
  out.set(EXHUME_PATHS.requirements, renderRequirements(autopsy, soul));
  out.set(EXHUME_PATHS.tasks, renderTasks(autopsy, soul));
  out.set(EXHUME_PATHS.product, renderProductSteering(autopsy, soul));
  out.set(EXHUME_PATHS.soulSteering, renderSoulSteering(soul));
  out.set(EXHUME_PATHS.structure, renderStructureSteering(autopsy, sortedFiles));
  out.set(EXHUME_PATHS.tech, renderTechSteering(autopsy));
  out.set(EXHUME_PATHS.soul, `${serialiseSoul(soul)}\n`);
  return new Map([...out.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

export interface WritePlan {
  write: string[];
  skip: string[];
}

/** Decide which paths to write. Existing paths are never overwritten unless `force`. */
export function planWrites(
  fileMap: FileMap,
  existingPaths: Iterable<string>,
  opts: { force?: boolean } = {},
): WritePlan {
  const existing = new Set(existingPaths);
  const write: string[] = [];
  const skip: string[] = [];
  for (const path of [...fileMap.keys()].sort()) {
    if (existing.has(path) && !opts.force) skip.push(path);
    else write.push(path);
  }
  return { write, skip };
}
