/**
 * EARS sentence builder (design: Exhume section).
 *
 * EARS (Easy Approach to Requirements Syntax) builds requirement
 * sentences from optional WHEN / IF preconditions and a mandatory
 * THE SYSTEM SHALL response. Pure and deterministic.
 */

export interface EarsParts {
  when?: string;
  if?: string;
  then: string;
}

/**
 * Build one EARS sentence.
 *
 * - `when` only:  `WHEN <when> THE SYSTEM SHALL <then>.`
 * - `if` only:    `IF <if> THE SYSTEM SHALL <then>.`
 * - both:         `WHEN <when> AND IF <if> THE SYSTEM SHALL <then>.`
 * - neither:      `THE SYSTEM SHALL <then>.`
 */
export function ears(parts: EarsParts): string {
  const then = parts.then.replace(/\.$/, '');
  let prefix = '';
  if (parts.when !== undefined && parts.if !== undefined) {
    prefix = `WHEN ${parts.when} AND IF ${parts.if} `;
  } else if (parts.when !== undefined) {
    prefix = `WHEN ${parts.when} `;
  } else if (parts.if !== undefined) {
    prefix = `IF ${parts.if} `;
  }
  return `${prefix}THE SYSTEM SHALL ${then}.`;
}
