# Requirements: Necromancer Core (`@necromancer/core`)

## Introduction

The core library turns any repository into structured knowledge Kiro can act on: an **autopsy** (why it no longer runs), a **soul** (the public contract it promised users), an **exhumation** (Kiro specs, steering and hooks written into the repo) and **drift** detection (did a change break the soul?). It is pure TypeScript, deterministic and fully testable without network.

## Glossary
- **VirtualRepo** — in-memory snapshot: `{ files: Map<string, string>, meta: { name, url?, firstCommit?, lastCommit?, stars?, license? } }`.
- **Finding** — one piece of evidence that something is dead or dying.
- **Autopsy** — all findings plus derived cause of death and a vitality score.
- **Soul** — the legacy public contract of the project.
- **Exhumation** — the set of files Necromancer writes into the target repo.

## Requirements

### Requirement 1 — Load a repository
**User story:** As a developer, I want to analyse a local folder or a public GitHub URL, so that I can autopsy any dead project.

1.1 WHEN given a local directory path THE SYSTEM SHALL build a VirtualRepo from all text files under 300 KB, skipping `node_modules`, `bower_components`, `vendor`, `dist`, `.git`.
1.2 WHEN given a GitHub URL (`https://github.com/<owner>/<repo>` with optional `/tree/<ref>`) THE SYSTEM SHALL download the tarball from `codeload.github.com`, extract it in memory and build a VirtualRepo without writing to disk.
1.3 WHEN the GitHub API is reachable THE SYSTEM SHALL fill `meta` with stars, license, created and last-pushed dates; IF the API returns 403 or 404 THEN THE SYSTEM SHALL continue with partial meta and record a warning.
1.4 IF the tarball exceeds 25 MB or 4,000 files THEN THE SYSTEM SHALL stop with a clear error naming the limit.

### Requirement 2 — Autopsy
**User story:** As a developer, I want every reason the project no longer runs listed with evidence, so that I trust the diagnosis.

2.1 THE SYSTEM SHALL evaluate every rule in the grimoire against the VirtualRepo and return Findings with `ruleId`, `severity` (`fatal|grave|haunting`), `title`, `file`, `line`, `evidence` (≤160 chars), `cure`, and optional `diedOn` (ISO date).
2.2 THE grimoire SHALL include at least these detectors: dead hosts (Yahoo YQL `query.yahooapis.com`, Yahoo image CDN `s.yimg.com`, Google Feed API, Twitter API v1/v1.1 public endpoints, Parse.com, Google Maps v2, Freebase), insecure `http://` script/style includes, JSONP `callback=?`, Bower (`bower.json`), Gulp 3 array dependencies (`gulp.task('x', [`), Grunt + Compass, `node-sass`, `"latest"` dependency pins, `engines.node` below 12, jQuery below 3, Flash (`.swf`, `swfobject`), AppCache `manifest=`, `document.write`.
2.3 THE SYSTEM SHALL derive `causeOfDeath` as the fatal finding with the earliest `diedOn`, falling back to the first fatal finding by rule order.
2.4 THE SYSTEM SHALL compute a `vitality` score from 0 to 100 where each fatal finding costs 25, grave 10, haunting 3, floored at 0.
2.5 THE SYSTEM SHALL produce an `epitaph`: `Here lies <name>. <firstYear>–<lastYear>. <description>.` using README first sentence or package.json description.
2.6 WHEN the same VirtualRepo is analysed twice THE SYSTEM SHALL return deeply equal autopsies (determinism).

### Requirement 3 — Soul extraction (legacy contract)
**User story:** As a maintainer, I want the old public API captured, so that the resurrection does not break existing users.

3.1 THE SYSTEM SHALL detect public entry points: jQuery plugins (`$.extend({ name:`, `$.fn.name =`), CommonJS `module.exports`, ES `export`, globals assigned on `window`.
3.2 FOR each entry point THE SYSTEM SHALL capture option names from defaults objects (e.g. `$.extend({ location: '', unit: 'f' }, options)`) with their default literal values.
3.3 THE SYSTEM SHALL capture callback payload shapes: for any object that receives ≥5 property assignments (`weather.temp = ...`) and is passed to a callback, record the property names, including one level of nested object keys.
3.4 THE SYSTEM SHALL capture DOM contract hints: CSS class names and element ids referenced from the project's own JS.
3.5 THE soul SHALL serialise to `necromancer.soul.json` with sorted keys and a `version: 1` field.

### Requirement 4 — Exhume (write Kiro files into the target)
**User story:** As a Kiro user, I want the repo to become a spec-driven Kiro project, so that Kiro can execute its resurrection.

4.1 THE SYSTEM SHALL render `.kiro/specs/resurrection/requirements.md` with: an introduction containing the epitaph and cause of death; one EARS requirement per fatal or grave finding group (grouped by ruleId); a "Preserve the soul" requirement listing every soul entry; a "Runs on today's platform" requirement (Node 20 LTS, evergreen browsers, HTTPS only); a "Tests" requirement.
4.2 THE SYSTEM SHALL render `design.md` with an architecture-before/after section, a cure table (finding → replacement → rationale), and a "Correctness properties" section with at least one property per soul callback payload and per numeric conversion found.
4.3 THE SYSTEM SHALL render `tasks.md` as Kiro checkbox tasks (`- [ ] 1. ...`) ordered: test harness first, soul contract tests second, one task per cure, modern build, demo page, docs; every task ends with `_Requirements: x.y_`.
4.4 THE SYSTEM SHALL render steering files `.kiro/steering/product.md`, `tech.md`, `structure.md`, `soul.md` (soul.md has `inclusion: always`).
4.5 THE SYSTEM SHALL render `.kiro/hooks/soul-drift.json` and `NECROMANCER.md` (death certificate) and `necromancer.soul.json`.
4.6 THE exhumation SHALL be returned as a FileMap (`Map<path, content>`); writing to disk is the caller's job; existing files are never overwritten unless `force` is set.
4.7 Rendering the same autopsy and soul twice SHALL give byte-identical output.

### Requirement 5 — Drift
**User story:** As a developer resurrecting code, I want to know instantly when a change breaks the old contract or reintroduces a dead dependency.

5.1 WHEN given a stored soul and a VirtualRepo THE SYSTEM SHALL extract the current soul and report `missing` (in stored, not current), `added`, and `changedDefaults`.
5.2 THE SYSTEM SHALL re-run only fatal rules and report any reintroduced dead host as drift.
5.3 THE drift result SHALL have `status: "alive" | "drifting" | "relapsed"` (relapsed = a fatal rule matched again).
