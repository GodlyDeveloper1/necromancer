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

## Grimoire (`src/grimoire/rules.ts`)

Rules are data. Helper `lineMatcher(re)` returns all `{line, evidence}` for a regex over lines. Initial rules (ids are stable):

| id | severity | detects | cure | diedOn |
|---|---|---|---|---|
| `dead-host:yql` | fatal | `query.yahooapis.com` | Open-Meteo (`api.open-meteo.com`) or the API's modern equivalent | 2019-01-03 |
| `dead-host:yimg-weather` | fatal | `s.yimg.com/zz/combo` / `s.yimg.com/os/mit/media` | Self-hosted SVG icon set | 2019-01-03 |
| `dead-host:google-feed` | fatal | `ajax.googleapis.com/ajax/services/feed` | Server-side RSS fetch / rss2json | 2016-12-15 |
| `dead-host:twitter-v1` | fatal | `api.twitter.com/1/` , `search.twitter.com` | Remove or proxy via official API | 2013-06-11 |
| `dead-host:parse` | fatal | `api.parse.com`, `Parse.initialize(` | Self-hosted Parse Server / Supabase | 2017-01-30 |
| `dead-host:freebase` | fatal | `googleapis.com/freebase` | Wikidata | 2016-05-02 |
| `dead-host:gmaps-v2` | fatal | `maps.google.com/maps?file=api&v=2` | Maps JS API v3 / Leaflet | 2013-11-19 |
| `runtime:flash` | fatal | `.swf`, `swfobject` | HTML5 canvas/video | 2020-12-31 |
| `build:gulp3-array-deps` | fatal | `gulp.task('x', [` | Vite / npm scripts or gulp.series | – |
| `build:node-sass` | fatal | `node-sass` in package.json | `sass` (Dart Sass) | – |
| `build:compass` | fatal | `grunt-contrib-compass`, `config.rb` with compass | Dart Sass | – |
| `build:bower` | grave | `bower.json` present | npm | – |
| `insecure:http-script` | grave | `<script src="http://`, `<link href="http://` | HTTPS / npm package | – |
| `net:jsonp` | grave | `callback=?` | `fetch` + CORS | – |
| `deps:latest-pin` | grave | `"latest"` version | pinned semver | – |
| `deps:old-node-engine` | grave | `engines.node` major < 12 | `>=20` | – |
| `deps:old-jquery` | haunting | jQuery 1.x/2.x from CDN or package | jQuery 3.7 or vanilla | – |
| `web:appcache` | haunting | `<html manifest=` | Service worker | – |
| `web:document-write` | haunting | `document.write(` | DOM APIs | – |

## Soul extraction (`src/soul/`)

Regex-and-brace-matching heuristics, no full parser (keeps the bundle tiny for the Vercel function):
- `$.extend({ <name>: function(options)` → `jquery-plugin`; `$.fn.<name> =` → `jquery-fn`; `module.exports =`, `export (function|const|default)`, `window.<Name> =`.
- Options: find `$.extend({ ... }, options)` or `Object.assign({ ... }, options)` inside the entry; parse the top-level `key: literal` pairs by scanning with a brace-depth counter.
- Payloads: collect `<obj>.<prop> = ` assignments per identifier inside the entry; keep identifiers with ≥5 props that also appear as an argument in `<something>(<obj>)`; nested: `<obj>.<prop> = { a: ..., b: ... }` adds `prop.a`, `prop.b`.
- DOM: string literals passed to `$('.x')`, `querySelector('#y')`, `addClass('z')`.
- Output sorted alphabetically everywhere.

## Exhume (`src/exhume/`)

Small template functions using tagged template literals (no template engine). EARS sentence builder:
`ears({ when?, if?, then: 'THE SYSTEM SHALL …' })`. Requirement grouping: findings grouped by `ruleId`, ordered fatal → grave → haunting, each requirement lists all evidence lines as acceptance criteria.

The generated `soul-drift.json` hook (target repo):
```json
{ "version": "v1", "hooks": [{ "name": "Soul drift check", "trigger": "FileSave",
  "matcher": "\\.(js|ts|mjs|html)$",
  "action": { "type": "agent",
    "prompt": "Call the necromancer `drift` MCP tool on this workspace root. If status is alive, reply with one line. If drifting or relapsed, list each missing soul path or relapse with file:line and propose the smallest fix that restores the contract. Do not edit files unless asked." } }] }
```
The hook uses the MCP tool (not a shell command) so it works without publishing the CLI to npm, and so the agent can explain drift in context.

## Drift (`src/drift/`)
Flatten souls to path strings (`simpleWeather.options.unit`, `simpleWeather.payload.weather.wind.speed`) and set-diff. Relapse = run fatal rules on current repo.

## Correctness properties (property-based tests with fast-check)

- **Property 1 — Determinism.** For any generated VirtualRepo, `runAutopsy(r)` deep-equals `runAutopsy(r)` and `exhume(a, s)` is byte-identical across runs. _Validates: 2.6, 4.7_
- **Property 2 — Vitality bounds.** For any multiset of findings, `0 ≤ vitality ≤ 100` and adding a finding never increases vitality. _Validates: 2.4_
- **Property 3 — Evidence is real.** For every finding, `repo.files.get(file).split('\n')[line-1]` contains `evidence` (after trimming/truncation). _Validates: 2.1_
- **Property 4 — Soul round-trip.** `parseSoul(JSON.stringify(soul))` deep-equals `soul`, and serialisation is key-sorted. _Validates: 3.5_
- **Property 5 — Drift identity.** For any soul `s`, `drift(s, s)` has status `alive` and empty `missing/added/changedDefaults`. Removing any one field from the current soul puts exactly that path in `missing`. _Validates: 5.1, 5.3_
- **Property 6 — No overwrite.** For any FileMap and existing file set, `planWrites(fileMap, existing, {force:false})` never includes an existing path. _Validates: 4.6_

## Testing
- Fixtures: `test/fixtures/simpleweather/` (copy of the dead plugin + gulpfile + index.html + package.json + bower.json, MIT notice kept), `test/fixtures/alive-esm/` (modern repo → vitality 100, no fatal findings).
- Snapshot tests for exhume output against the simpleweather fixture.
