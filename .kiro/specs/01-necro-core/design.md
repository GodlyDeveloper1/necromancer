# Design: Necromancer Core

## Overview

```
 GitHub URL / path
        │  fromGitHub() / fromDisk()          (adapters, the only I/O)
        ▼
   VirtualRepo ──► runAutopsy(repo, rules) ──► Autopsy
        │                                         │
        └──────► extractSoul(repo) ──► Soul ──────┤
                                                  ▼
                                     exhume(autopsy, soul) ──► FileMap
   stored Soul + VirtualRepo ──► drift() ──► Drift
```

All functions after the adapters are pure and synchronous.

## Resolved conventions (normative)

These decisions resolve ambiguities in the requirements; implementers must follow them.

1. **Finding granularity.** One `Finding` per (rule, file, **line**). A rule that matches five lines in one file yields five findings. Presence rules (e.g. `build:bower`) are the exception: one finding per file, at the first line whose text proves the manifest exists (see rule notes below).
2. **Vitality charges per disease, not per symptom.** Requirement 2.4's "each fatal finding costs 25" is read per *distinct ruleId present in the autopsy*: every rule that produced at least one finding is charged once — fatal 25, grave 10, haunting 3 — floored at 0. A repo with YQL on nine lines is one dead API, not nine. This keeps the score meaningful for large repos and keeps Property 2 (adding a finding never increases vitality) true.
3. **Evidence format.** `evidence` is always the *matching line, trimmed, truncated to 160 characters*. No extraction of just the match, no ellipsis markers. Property 3 therefore checks: `line.trim().slice(0, 160).includes(evidence)` and `evidence !== ''`.
4. **Presence-rule evidence.** Rules that fire on a file's existence or JSON content still report a real line: run the underlying regex against the raw file text and use the first matching line (e.g. `deps:latest-pin` matches the literal `"latest"` in `package.json`; `deps:old-node-engine` matches `"node": ">=0.8.0"`; `build:bower` matches the first `"key":` line of `bower.json`, e.g. `  "name": "simpleWeather",`). No finding ever reports a line its own file does not contain.
5. **Determinism rule.** No `Date.now()`, no `Math.random()`, no `Map` iteration without explicit key sorting in any output path. Rule evaluation order is the grimoire table order; findings are then sorted by (severity rank: fatal→grave→haunting, then ruleId, then file, then line).
6. **`analysedAt`.** The core never reads the clock. `exhume(autopsy, soul, { analysedAt })` takes an optional ISO string supplied by the caller (CLI/MCP); when omitted, the death certificate header uses `meta.lastCommit` or the literal `unknown`. Byte-identity (4.7) holds for identical inputs, including identical `analysedAt`.
7. **Epitaph fallbacks.** Description = package.json `description`, else the first prose sentence of README (skip the `#` heading line and badge-only lines, then take text up to the first `.`). Years: if `firstCommit` or `lastCommit` is unknown (e.g. disk repo without git), omit the `<firstYear>–<lastYear>. ` clause entirely rather than rendering placeholders. For simpleWeather this yields: `Here lies simpleWeather. 2013–2019. A simple jQuery plugin to display current weather data for any location and doesn't get in your way.`

## Types (`src/types.ts`)

```ts
export type Severity = 'fatal' | 'grave' | 'haunting';
export interface RepoMeta { name: string; url?: string; description?: string;
  firstCommit?: string; lastCommit?: string; stars?: number; license?: string; warnings: string[] }
export interface VirtualRepo { files: Map<string, string>; meta: RepoMeta }
export interface Rule { id: string; severity: Severity; title: string; cure: string;
  diedOn?: string; appliesTo: RegExp;            // file path filter
  match: (content: string, path: string) => Array<{ line: number; evidence: string }> }
export interface Finding { ruleId: string; severity: Severity; title: string; file: string;
  line: number; evidence: string; cure: string; diedOn?: string }
export interface Autopsy { meta: RepoMeta; findings: Finding[]; causeOfDeath: Finding | null;
  vitality: number; epitaph: string; counts: Record<Severity, number> }
export interface SoulEntry { kind: 'jquery-plugin' | 'jquery-fn' | 'cjs' | 'esm' | 'global';
  name: string; file: string; options: Record<string, string>; payloads: Record<string, string[]> }
export interface Soul { version: 1; entries: SoulEntry[]; dom: { classes: string[]; ids: string[] } }
export type FileMap = Map<string, string>;
export interface Drift { status: 'alive' | 'drifting' | 'relapsed'; missing: string[]; added: string[];
  changedDefaults: Array<{ key: string; was: string; now: string }>; relapses: Finding[] }
```

`SoulEntry.options` values are **serialised literals**, all strings:
- string literal → its unquoted value (`'f'` → `"f"`, `''` → `""`)
- number/boolean → decimal text (`'f'`… `30` → `"30"`, `true` → `"true"`)
- function expression (e.g. `success: function(weather){}`) → the sentinel `"function"` — the fact that a callback exists is the contract; its body is not.

`Drift.changedDefaults[].key` is a **flattened soul path** (see Drift section), e.g. `simpleWeather.options.unit`.

## VirtualRepo adapters (`src/repo/`)

**`fromDisk(path)`**
- Skip dirs: `node_modules`, `bower_components`, `vendor`, `dist`, `.git`. Also skip `*.min.js` and `*.min.css`, but append a deterministic note per skipped file to `meta.warnings` (`"skipped minified: <path>"`) so presence is recorded without polluting analysis.
- Text filter: extension allowlist (`js mjs cjs ts tsx json html htm css scss less md txt xml yml yaml`), plus dot-config names (`.jshintrc`, `.editorconfig`), plus any other file whose first 8 KB contains no NUL byte. Size cap 300 KB.
- Years: if `.git` exists, `git log --format=%cI -1` / `git log --format=%cI --reverse -1` supply `lastCommit`/`firstCommit` (this is the adapter's I/O allowance); otherwise both stay undefined (see epitaph fallback).

**`fromGitHub(url)`**
- Accepted URL shapes: `https://github.com/<owner>/<repo>`, optional trailing `.git`, optional `/tree/<ref>`.
- When no ref is given, fetch `api.github.com/repos/<owner>/<repo>` **first** and use its `default_branch` as the tarball ref (codeload's literal `HEAD` is unreliable; don't depend on it). If the API call fails, retry the tarball with the owner's most likely default `master` and record a warning.
- Tarball: `https://codeload.github.com/<owner>/<repo>/tar.gz/<ref>`, streamed through `tar` in memory, top-level `<repo>-<ref>/` prefix stripped. Enforce 25 MB and 4,000 files *before* full extraction (count entries as they stream; abort and throw naming the exceeded limit). Same text/minified/skip filters as `fromDisk`.
- Meta: `name`, `url`, `description`, `stars`, `license`, `firstCommit` = `created_at`, `lastCommit` = `pushed_at`. On 403 (rate limit) or 404: continue with partial meta and push a warning, never throw.

## Grimoire (`src/grimoire/rules.ts`)

Rules are data. Helper `lineMatcher(re)` compiles with `g`+`m`, walks `String.matchAll`, derives `line` by counting `\n` before the match index, and returns `{line, evidence}` per convention 3. One match per line is reported even if a regex could match twice on that line. Initial rules (ids stable, **table order is normative** — it is the tie-break for both `causeOfDeath` and output ordering):

| id | severity | detects (concrete match) | cure | diedOn |
|---|---|---|---|---|
| `dead-host:yql` | fatal | `query.yahooapis.com` | Open-Meteo (`api.open-meteo.com`) or the API's modern equivalent | 2019-01-03 |
| `dead-host:yimg-weather` | fatal | `s.yimg.com/zz/combo`, `s.yimg.com/os/mit/media` | Self-hosted SVG icon set | 2019-01-03 |
| `dead-host:google-feed` | fatal | `ajax.googleapis.com/ajax/services/feed` | Server-side RSS fetch / rss2json | 2016-12-15 |
| `dead-host:twitter-v1` | fatal | `api.twitter.com/1/`, `search.twitter.com` | Remove or proxy via official API | 2013-06-11 |
| `dead-host:parse` | fatal | `api.parse.com`, `Parse.initialize(` | Self-hosted Parse Server / Supabase | 2017-01-30 |
| `dead-host:freebase` | fatal | `googleapis.com/freebase` | Wikidata | 2016-05-02 |
| `dead-host:gmaps-v2` | fatal | `maps.google.com/maps?file=api&v=2` | Maps JS API v3 / Leaflet | 2013-11-19 |
| `runtime:flash` | fatal | `swfobject`, `application/x-shockwave-flash`, `.swf` inside string literals (binary `.swf` files never enter the VirtualRepo, so detection is by reference) | HTML5 canvas/video | 2020-12-31 |
| `build:gulp3-array-deps` | fatal | `gulp.task(<quoted-name>, [<string>]` (array literal as 2nd arg) | Vite / npm scripts or gulp.series | – |
| `build:node-sass` | fatal | `"node-sass"` in package.json deps or devDeps | `sass` (Dart Sass) | – |
| `build:compass` | fatal | `grunt-contrib-compass` in any package manifest, or a top-level `config.rb` containing `compass` | Dart Sass | – |
| `build:bower` | grave | first `"key":` line of a root `bower.json` (presence rule) | npm | – |
| `insecure:http-script` | grave | `<script src="http://`, `<link href="http://`, `<script async src="http://` | HTTPS / npm package | – |
| `net:jsonp` | grave | `callback=?` | `fetch` + CORS | – |
| `deps:latest-pin` | grave | `"latest"` as a version value in package.json / bower.json | pinned semver | – |
| `deps:old-node-engine` | grave | `"node":` in an `engines` block whose version string has major < 12 (parse the first integer after optional `>=`/`^`/`~`, e.g. `">=0.8.0"` → 0) | `>=20` | – |
| `deps:old-jquery` | haunting | CDN path `.../jquery/<major.minor>/` with major 1 or 2 (e.g. `jquery/2.0.2/`), or a `jquery` dependency pinned to `1.x`/`2.x` in a manifest (a floor like `">= 1.2.0"` also matches — it *permits* 1.x) | jQuery 3.7 or vanilla | – |
| `web:appcache` | haunting | `<html ... manifest=` | Service worker | – |
| `web:document-write` | haunting | `document.write(` | DOM APIs | – |

`appliesTo` path filters: host/deps/build rules over source and manifest files; `insecure:http-script`, `web:appcache` over `.html`/`.htm` only; `deps:*` over `package.json`, `bower.json`, `simpleweather.jquery.json`, `component.json`.

**Expected simpleWeather fixture outcome** (verified against the real repo): fatal = `dead-host:yql` (1 line), `dead-host:yimg-weather` (6 lines in `jquery.simpleWeather.js`), `build:gulp3-array-deps` (2 lines in `gulpfile.js`); grave = `build:bower`, `insecure:http-script` (4 lines in `index.html`), `net:jsonp` (1 line), `deps:latest-pin` (8 lines), `deps:old-node-engine` (1 line); haunting = `deps:old-jquery` (1 line, CDN + manifest). Distinct rules: 3 fatal (75) + 5 grave (50) + 1 haunting (3) → vitality **0**, matching "dead".

## Autopsy (`src/autopsy/`)

- Sort findings per convention 5.
- `causeOfDeath`: among fatal findings, order by `(diedOn ?? '9999-12-31', rule table index, file, line)`; take the first. For simpleWeather, `dead-host:yql` (2019-01-03) and `dead-host:yimg-weather` (2019-01-03) tie on date; table order makes **yql** the cause of death.
- `vitality`: per convention 2, `100 - Σ per distinct ruleId (fatal 25, grave 10, haunting 3)`, floored at 0.
- `counts`: findings per severity (not per rule).
- `epitaph`: per convention 7.

## Soul extraction (`src/soul/`)

Regex-and-brace-matching heuristics, no full parser (keeps the bundle tiny for the Vercel function). Anchored on the simpleWeather shape:

- **Entry points.** `jquery-plugin`: `/\$\((?:jQuery|\$)\)|\(function\s*\(\$\)\)/` wrapper containing `$.extend(\s*{\s*(\w+)\s*:\s*function\s*\(` — whitespace and newlines allowed everywhere (the real source is `$.extend({\n    simpleWeather: function(options){`). `jquery-fn`: `$.fn.<name>\s*=`. `cjs`: `module.exports`. `esm`: `^export\s+(function|const|default)`. `global`: `window.<Name>\s*=`. One entry per detected name; dedupe by (kind, name).
- **Options.** Inside the entry body, match `(\w+)\s*=\s*\$\.extend\(\s*\{` (covers the real form `options = $.extend({...}, options)`) or `$.extend(\s*\{...\},\s*(\w+))` / `Object.assign({...}, <x>)`. From the first object literal, take top-level `key: literal` pairs using a brace-depth scanner that respects quotes. Values per the types section (`success`/`error` → `"function"`).
- **Payloads.** Collect assignments `(\w+)\.(\w+)\s*=` per identifier inside the entry. An identifier qualifies as a payload object when it has ≥5 distinct property assignments **and** appears as a direct argument of a call — plain `fn(obj)` **or** method receiver `a.b(obj)` (the real call is `options.success(weather)`). Nested keys, one level, from two sources: object literals `obj.prop = { k: … }` (e.g. `weather.units = {temp, distance, pressure, speed}` → `units.temp`, `units.distance`, `units.pressure`, `units.speed`) and later dot assignments (`weather.alt.unit = 'c'` → `alt.unit`). Payload keys are stored **without** the object name prefix, under the object name: `payloads.weather = ['alt.high', 'alt.low', 'alt.temp', 'alt.unit', 'city', 'country', 'forecast', 'heatindex', 'high', 'humidity', 'image', 'link', 'low', 'pressure', 'region', 'rising', 'sunrise', 'sunset', 'temp', 'text', 'thumbnail', 'title', 'units.distance', 'units.pressure', 'units.speed', 'units.temp', 'updated', 'wind.chill', 'wind.direction', 'wind.speed', …]`. The `forecast` array's element fields (`alt.high`, `alt.low`, `image`, `thumbnail`, plus the source forecast fields) are recorded as `weather.forecast` being present; element keys are captured at one level under a `forecast.*` prefix only if the array items are built by assignments in-file (they are, via the `forecast` var, but with <5 assignments it stays a plain `forecast` key).
- **DOM hints.** String literals inside `$('.x')`, `$('#y')`, `querySelector('#y')`, `querySelector('.x')`, `addClass('z')`, `removeClass`, `toggleClass`, `hasClass`. Split `a.b.c` selectors into per-class entries.
- Everything sorted alphabetically; serialisation is key-sorted `JSON.stringify` with a `version: 1` field (3.5).

## Exhume (`src/exhume/`)

Small template functions using tagged template literals (no template engine). EARS sentence builder:
`ears({ when?, if?, then: 'THE SYSTEM SHALL …' })`. Requirement grouping: findings grouped by `ruleId`, ordered fatal → grave → haunting, each requirement lists all evidence lines as acceptance criteria.

Rendered file set (exact paths in the FileMap):

```
.kiro/specs/resurrection/requirements.md
.kiro/specs/resurrection/design.md
.kiro/specs/resurrection/tasks.md
.kiro/steering/product.md
.kiro/steering/tech.md
.kiro/steering/structure.md
.kiro/steering/soul.md          (front-matter `inclusion: always`)
.kiro/hooks/soul-drift.json
NECROMANCER.md
necromancer.soul.json
```

`design.md` renderer's correctness properties: one property per payload object (weather round-trip: every captured field survives the Open-Meteo mapping, with explicit unit conversions for `alt.temp/high/low` mirroring `getAltTemp`: F→C `Math.round((5/9)*(t-32))`, C→F `Math.round((9/5)*t+32)` — note `getAltTemp`'s C→F branch omits the +32 only when unit is 'c'… it adds 32; capture the formula as-is) and one per numeric conversion found in the source (heat index formula, `compass[Math.round(direction / 22.5)]` with 16-point compass and wraparound at 360°).

The generated `soul-drift.json` hook (target repo):
```json
{ "version": "v1", "hooks": [{ "name": "Soul drift check", "trigger": "FileSave",
  "matcher": "\\.(js|ts|mjs|html)$",
  "action": { "type": "agent",
    "prompt": "Call the necromancer `drift` MCP tool on this workspace root. If status is alive, reply with one line. If drifting or relapsed, list each missing soul path or relapse with file:line and propose the smallest fix that restores the contract. Do not edit files unless asked." } }] }
```

The hook uses the MCP tool (not a shell command) so it works without publishing the CLI to npm, and so the agent can explain drift in context.

`exhume()` returns the FileMap only. `planWrites(fileMap, existingPaths, { force })` returns the subset of paths that may be written: everything not in `existingPaths`, or everything when `force`. Callers (CLI/MCP) write to disk.

## Drift (`src/drift/`)

Flatten both souls to path strings: `simpleWeather.options.unit`, `simpleWeather.payloads.weather.temp`, `simpleWeather.payloads.weather.wind.speed`, `simpleWeather.dom.classes.<class>`. Set operations:
- `missing` = stored − current, `added` = current − stored (sorted).
- `changedDefaults` = intersection of `*.options.*` paths whose stored value ≠ current value.
- Relapse = run **fatal rules only** on the current VirtualRepo; any finding is a relapse.
- `status`: `"relapsed"` if any relapse, else `"drifting"` if `missing ∪ added ∪ changedDefaults` is non-empty, else `"alive"`. (A relapse outranks drift; drift without relapse is not "alive".)

## Correctness properties (property-based tests with fast-check)

- **Property 1 — Determinism.** For any generated VirtualRepo, `runAutopsy(r)` deep-equals `runAutopsy(r)` and `exhume(a, s, { analysedAt: fixed })` is byte-identical across runs. _Validates: 2.6, 4.7_
- **Property 2 — Vitality bounds.** For any multiset of findings, `0 ≤ vitality ≤ 100` and adding a finding never increases vitality (per convention 2: unchanged if its rule was already present, lower otherwise). _Validates: 2.4_
- **Property 3 — Evidence is real.** For every finding, `repo.files.get(file).split('\n')[line-1].trim().slice(0,160).includes(evidence)`. _Validates: 2.1_
- **Property 4 — Soul round-trip.** `parseSoul(JSON.stringify(soul))` deep-equals `soul`, and serialisation is key-sorted. _Validates: 3.5_
- **Property 5 — Drift identity.** For any soul `s`, `drift(s, s)` has status `alive` and empty `missing/added/changedDefaults`. Removing any one flattened path from the current soul puts exactly that path in `missing` (or `changedDefaults` if it is an option whose default changed). _Validates: 5.1, 5.3_
- **Property 6 — No overwrite.** For any FileMap and existing file set, `planWrites(fileMap, existing, {force:false})` never includes an existing path. _Validates: 4.6_

## Testing

- Fixtures: `test/fixtures/simpleweather/` (copy of the dead plugin + gulpfile + index.html + package.json + bower.json + MIT-LICENSE.txt + component.json + simpleweather.jquery.json, MIT notice kept; `index.html` trimmed to the head + script includes if the 120 KB original is awkward — keep the four `http://` script lines), `test/fixtures/alive-esm/` (modern repo → vitality 100, no fatal findings).
- Fixture test for the expected autopsy outcome in the grimoire section (exact rule set, vitality 0, cause `dead-host:yql`).
- Soul fixture test: entry `simpleWeather` (jquery-plugin), options `location: ""`, `woeid: ""`, `unit: "f"`, `success: "function"`, `error: "function"`, payload `weather` including `temp, high, low, city, region, wind.speed, wind.direction, alt.temp, units.temp, forecast`.
- Snapshot tests for exhume output against the simpleweather fixture (with a fixed `analysedAt`).
