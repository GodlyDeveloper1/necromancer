/**
 * Renderer for `.kiro/specs/resurrection/design.md` (requirement 4.2).
 *
 * Sections: architecture before/after, cure table
 * (finding → replacement → rationale), correctness properties —
 * at least one per soul callback payload and one per numeric
 * conversion found in the source (derived from the soul payloads:
 * alt temperatures → getAltTemp, heatindex → the Rothfusz
 * regression, wind direction → the 16-point compass).
 *
 * Pure, synchronous, deterministic.
 */

import type { Autopsy, Soul } from '../types.js';
import { buildPlan, anyPayloadKey } from './plan.js';
import { groupFindings, type RuleGroup } from './group.js';
import { normalise } from './renderRequirements.js';

/** Deterministic rationale per rule family. */
function rationaleFor(g: RuleGroup): string {
  if (g.diedOn !== undefined) {
    return `The host was retired on ${g.diedOn}; every call fails today.`;
  }
  const table: Array<[RegExp, string]> = [
    [/^build:gulp3-array-deps$/, 'Gulp 3 array-dependency tasks do not install or run on Node 20.'],
    [/^build:node-sass$/, 'node-sass is abandoned and fails to build on modern Node; Dart Sass is the supported implementation.'],
    [/^build:compass$/, 'Compass and the Ruby toolchain are dead; Dart Sass covers the styles.'],
    [/^build:bower$/, 'Bower is deprecated and its registry unreliable; npm is the supported package manager.'],
    [/^insecure:/, 'Browsers block mixed content; plain-HTTP scripts never load on HTTPS pages.'],
    [/^net:jsonp$/, 'JSONP is a security hazard and dead in practice; fetch with CORS is the supported pattern.'],
    [/^deps:latest-pin$/, '`latest` pins are non-reproducible installs by definition.'],
    [/^deps:old-node-engine$/, 'The declared engine predates Node 12 and blocks modern tooling.'],
    [/^deps:old-jquery$/, 'jQuery 1.x/2.x are unsupported and carry known XSS advisories.'],
    [/^web:appcache$/, 'AppCache was removed from every evergreen browser; service workers replace it.'],
    [/^web:document-write$/, 'document.write breaks parser behaviour and blocks rendering.'],
    [/^runtime:flash$/, 'Flash player support ended 2020-12-31; canvas/video replace it.'],
  ];
  for (const [re, text] of table) if (re.test(g.ruleId)) return text;
  return `The ${g.severity} rule \`${g.ruleId}\` fires ${g.evidence.length} time(s); the replacement removes the failure mode.`;
}

export function renderDesign(autopsy: Autopsy, soul: Soul): string {
  const plan = buildPlan(autopsy, soul);
  const name = autopsy.meta.name;
  const groups = plan.groups;
  const lines: string[] = [];

  lines.push(`# Design: ${name} Resurrection`);
  lines.push('');

  // ------------------------------------------------------------------ arch
  lines.push('## Architecture — before and after');
  lines.push('');
  lines.push('### Before (at time of death)');
  lines.push('');
  lines.push('```');
  lines.push('index.html');
  lines.push('  └─► jQuery 1.x/2.x (CDN, http://)');
  lines.push('        └─► jquery.simpleWeather.js (IIFE plugin)');
  lines.push('              ├─► YQL / dead hosts (query.yahooapis.com, s.yimg.com)');
  lines.push('              ├─► JSONP transport (callback=?)');
  lines.push('              └─► gulp 3 build, bower manifest, node < 12');
  lines.push('```');
  lines.push('');
  lines.push('### After (resurrection)');
  lines.push('');
  lines.push('```');
  lines.push('demo/index.html (HTTPS only)');
  lines.push('  └─► ESM module (src/simpleWeather.ts)');
  lines.push('        ├─► fetch + CORS (Open-Meteo or equivalent live API)');
  lines.push('        ├─► self-hosted SVG icon set');
  lines.push('        ├─► vitest unit + property tests');
  lines.push('        └─► necromancer.soul.json drift check (.kiro/hooks/soul-drift.json)');
  lines.push('```');
  lines.push('');

  // -------------------------------------------------------------- cure table
  lines.push('## Cure table');
  lines.push('');
  lines.push('| # | Finding (severity, occurrences) | Replacement | Rationale |');
  lines.push('|---|---|---|---|');
  groups.forEach((g, i) => {
    const finding = `\`${g.ruleId}\` — ${g.title} (${g.severity}, ${g.evidence.length}×)`;
    const replacement = g.cure.replace(/\|/g, '\\|');
    const rationale = rationaleFor(g).replace(/\|/g, '\\|');
    lines.push(`| ${i + 1} | ${finding} | ${replacement} | ${rationale} |`);
  });
  lines.push('');
  lines.push(
    `Cures are applied top to bottom; the order matches the requirement order (fatal first, then grave, then haunting). Each cure traces to Requirement ${
      groups.length > 0 ? `1–${groups.length}` : '—'
    } in \`requirements.md\`.`,
  );
  lines.push('');

  // ------------------------------------------------- correctness properties
  lines.push('## Correctness properties');
  lines.push('');
  lines.push(
    'Every property below is enforced by a fast-check property test in the resurrected codebase. Each soul callback payload gets one property; each numeric conversion found in the source gets one property.',
  );
  lines.push('');

  let p = 0;
  for (const entry of soul.entries) {
    for (const payload of Object.keys(entry.payloads).sort()) {
      const fields = entry.payloads[payload];
      p++;
      lines.push(`### P${p} — \`${entry.name}\` payload \`${payload}\` round-trip`);
      lines.push('');
      lines.push(
        `**Validates: Requirement ${plan.soulReq}** — for any weather-shaped input from the modern data source, every captured field of the \`${payload}\` payload survives the mapping and reaches the legacy \`${entry.name}\` callback: ${fields
          .map((k) => `\`${k}\``)
          .join(', ')}.`,
      );
      lines.push('');
      lines.push('```');
      lines.push(`fc.property(fc.record(fieldArbitraries), (data) => {`);
      lines.push(`  const payload = mapTo${capitalize(payload)}(data);`);
      lines.push(`  for (const field of ${JSON.stringify(fields)}) {`);
      lines.push('    expect(get(payload, field)).toBeDefined();');
      lines.push('  }');
      lines.push('});');
      lines.push('```');
      lines.push('');
    }
  }

  if (anyPayloadKey(soul, (k) => /^alt\.(temp|high|low|unit)$/.test(k) || k === 'alt')) {
    p++;
    lines.push(`### P${p} — alternate-unit temperature conversion (\`getAltTemp\`)`);
    lines.push('');
    lines.push('The legacy source converts units with `getAltTemp`:');
    lines.push('');
    lines.push('- F → C: `Math.round((5.0/9.0)*(temp-32.0))`');
    lines.push('- C → F: `Math.round((9.0/5.0)*temp+32.0)`');
    lines.push('');
    lines.push('**Property:** for every temperature `t` and unit `u`:');
    lines.push('');
    lines.push('```');
    lines.push('fc.property(fc.integer(-100, 150), fc.constantFrom("f", "c"), (t, u) => {');
    lines.push('  const alt = getAltTemp(u, t);            // resurrected implementation');
    lines.push('  const legacy = u === "f"');
    lines.push('    ? Math.round((5.0/9.0)*(t-32.0))');
    lines.push('    : Math.round((9.0/5.0)*t+32.0);');
    lines.push('  expect(alt).toBe(legacy);');
    lines.push('  // round trip: converting twice returns the original (up to rounding)');
    lines.push('  expect(getAltTemp(u === "f" ? "c" : "f", alt)).toBeOneOf([t-1, t, t+1]);');
    lines.push('});');
    lines.push('```');
    lines.push('');
  }

  if (anyPayloadKey(soul, (k) => k.includes('heatindex'))) {
    p++;
    lines.push(`### P${p} — heat index formula (Rothfusz regression)`);
    lines.push('');
    lines.push(
      'The legacy source computes `weather.heatindex` with the Rothfusz regression when temp < 80 and humidity < 40, otherwise passes the temperature through.',
    );
    lines.push('');
    lines.push('**Property:** the resurrected implementation returns exactly the legacy value for all inputs:');
    lines.push('');
    lines.push('```');
    lines.push('fc.property(fc.integer(-80, 120), fc.integer(0, 100), (temp, humidity) => {');
    lines.push('  const legacy = (temp < 80 && humidity < 40)');
    lines.push('    ? -42.379 + 2.04901523*temp + 10.14333127*humidity');
    lines.push('      - 0.22475541*temp*humidity - 6.83783e-3*temp*temp');
    lines.push('      - 5.481717e-2*humidity*humidity + 1.22874e-3*temp*temp*humidity');
    lines.push('      + 8.5282e-4*temp*humidity*humidity - 1.99e-6*temp*temp*humidity*humidity');
    lines.push('    : temp;');
    lines.push('  expect(heatIndex(temp, humidity)).toBeCloseTo(legacy, 6);');
    lines.push('});');
    lines.push('```');
    lines.push('');
  }

  if (anyPayloadKey(soul, (k) => k.includes('direction'))) {
    p++;
    lines.push(`### P${p} — 16-point compass with 360° wraparound`);
    lines.push('');
    lines.push(
      'The legacy source maps degrees to a label via `compass[Math.round(direction / 22.5)]` over the 17-entry array `["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW","N"]` (the last `N` handles 360°).',
    );
    lines.push('');
    lines.push('**Property:** for every direction `d` in `[0, 360)`, the resurrected mapping equals the legacy expression, including the wraparound at 360°:');
    lines.push('');
    lines.push('```');
    lines.push('fc.property(fc.integer(0, 359), (d) => {');
    lines.push('  const compass = ["N","NNE","NE","ENE","E","ESE","SE","SSE",');
    lines.push('                   "S","SSW","SW","WSW","W","WNW","NW","NNW","N"];');
    lines.push('  expect(compassLabel(d)).toBe(compass[Math.round(d / 22.5)]);');
    lines.push('  expect(compassLabel(d)).toBe(compassLabel(d % 360));  // wraparound');
    lines.push('});');
    lines.push('```');
    lines.push('');
  }

  if (p === 0) {
    lines.push('_No soul payloads or numeric conversions were detected; add properties as the resurrection introduces logic._');
    lines.push('');
  }

  return normalise(lines);
}

function capitalize(s: string): string {
  return s === '' ? s : s[0].toUpperCase() + s.slice(1);
}
