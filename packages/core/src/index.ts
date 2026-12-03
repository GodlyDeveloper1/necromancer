export const NECROMANCER_VERSION = '0.1.0';

/** Smoke-test helper: returns the package's own name. */
export function packageName(): string {
  return '@necromancer/core';
}
export * from './types.js';
export { grimoireRules, ruleIndexOf, lineMatcher, lineEvidence, majorOf } from './grimoire/rules.js';
export type { LineEvidence } from './grimoire/rules.js';
export { fromDisk } from './repo/fromDisk.js';
export { fromGitHub, parseGitHubUrl } from './repo/fromGitHub.js';
export type { FromGitHubOptions, GitHubCoords } from './repo/fromGitHub.js';
export {
  runAutopsy,
  sortFindings,
  computeVitality,
  deriveCauseOfDeath,
  buildEpitaph,
} from './autopsy/runAutopsy.js';
export { extractSoul, serialiseLiteral } from './soul/extract.js';
export { serialiseSoul, parseSoul, canonicaliseSoul } from './soul/serialise.js';
export { runAutopsy as autopsy } from './autopsy/runAutopsy.js';
export { isNecromancerArtifact } from './autopsy/runAutopsy.js';
export { renderRequirements } from './exhume/renderRequirements.js';
export { renderDesign } from './exhume/renderDesign.js';
export { renderTasks, designProperties } from './exhume/renderTasks.js';
export {
  renderProductSteering,
  renderTechSteering,
  renderStructureSteering,
  renderSoulSteering,
  renderDriftHook,
  renderDeathCertificate,
} from './exhume/renderSteering.js';
export { exhume, planWrites, EXHUME_PATHS } from './exhume/exhume.js';
export type { WritePlan } from './exhume/exhume.js';
export { ears } from './exhume/ears.js';
export { drift, diffSouls, flattenSoul, relapses, statusOf } from './drift/drift.js';
export { resolveTarget, isGitHubUrl, explainFile } from './target.js';
export type { Explanation } from './target.js';
export { writeExhumation, readStoredSoul } from './io.js';
export type { WriteResult } from './io.js';
