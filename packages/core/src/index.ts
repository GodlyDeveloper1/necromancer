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
