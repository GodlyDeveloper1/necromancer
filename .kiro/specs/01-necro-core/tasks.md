# Implementation Plan: Necromancer Core

- [x] 1. Scaffold the monorepo and core package
  - Root `package.json` (private, `"type": "module"`, workspaces `packages/*`, `web`), `tsconfig.base.json` (strict, ES2022, NodeNext), `.gitignore` (node_modules, dist, .vercel — NOT .kiro), `.nvmrc` with `20`.
  - `packages/core` with tsup, vitest, fast-check; `npm test -w @necromancer/core` runs green with one smoke test.
  - _Requirements: 1.1_

- [x] 2. Types and VirtualRepo adapters
  - [x] 2.1 Write `src/types.ts` exactly as in design.md.
    - _Requirements: 1.1, 2.1, 3.5_
  - [x] 2.2 Implement `fromDisk(path)` with the skip list and 300 KB / text-extension filter.
    - _Requirements: 1.1_
  - [x] 2.3 Implement `fromGitHub(url)`: parse owner/repo/ref, fetch `https://codeload.github.com/<o>/<r>/tar.gz/<ref|HEAD>`, stream through `tar` in memory, strip the top folder, enforce 25 MB / 4,000 files; fetch `api.github.com/repos/<o>/<r>` for meta, warnings on 403/404.
    - _Requirements: 1.2, 1.3, 1.4_
  - [x] 2.4 Unit tests for URL parsing and limit errors (mock fetch).
    - _Requirements: 1.2, 1.4_

- [x] 3. Grimoire and autopsy
  - [x] 3.1 Create the simpleweather fixture in `test/fixtures/simpleweather/` (plugin JS, gulpfile.js, index.html, package.json, bower.json, MIT-LICENSE.txt) from github.com/monkeecreate/jquery.simpleWeather.
    - _Requirements: 2.2_
  - [x] 3.2 Implement `lineMatcher` and every rule in the design table in `src/grimoire/rules.ts`.
    - _Requirements: 2.2_
  - [x] 3.3 Implement `runAutopsy`: run rules, sort findings (severity, file, line), derive `causeOfDeath`, `vitality`, `counts`, `epitaph`.
    - _Requirements: 2.1, 2.3, 2.4, 2.5_
  - [x] 3.4 Fixture test: simpleweather autopsy contains `dead-host:yql`, `dead-host:yimg-weather`, `build:gulp3-array-deps`, `insecure:http-script`, `net:jsonp`, `build:bower`, `deps:latest-pin`; cause of death is `dead-host:yql`; alive-esm has vitality 100.
    - _Requirements: 2.2, 2.3_
  - [x] 3.5 Property tests 1 (determinism), 2 (vitality bounds), 3 (evidence is real) with fast-check arbitraries that build random VirtualRepos seeded with dead-host snippets.
    - _Requirements: 2.1, 2.4, 2.6_

- [ ] 4. Soul extraction
  - [ ] 4.1 Implement brace-depth scanner utilities (`findBlock`, `topLevelPairs`).
    - _Requirements: 3.2_
  - [ ] 4.2 Implement entry-point detection, options, payload shapes (with one nested level), DOM hints.
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [ ] 4.3 Fixture test: simpleweather soul has entry `simpleWeather` (jquery-plugin) with options `location, woeid, unit, success, error` and payload `weather` including `temp, high, low, city, region, wind.speed, wind.direction, alt.temp, forecast`.
    - _Requirements: 3.1, 3.2, 3.3_
  - [ ] 4.4 Property test 4 (soul round-trip, sorted keys).
    - _Requirements: 3.5_

- [ ] 5. Exhume
  - [ ] 5.1 EARS builder + requirements.md renderer (groups by ruleId, soul requirement, platform requirement, tests requirement).
    - _Requirements: 4.1_
  - [ ] 5.2 design.md renderer (before/after, cure table, correctness properties per payload and per conversion function such as `getAltTemp`).
    - _Requirements: 4.2_
  - [ ] 5.3 tasks.md renderer with ordering rules and `_Requirements:_` lines.
    - _Requirements: 4.3_
  - [ ] 5.4 Steering renderers (product, tech, structure, soul with `inclusion: always`), hook renderer, death certificate `NECROMANCER.md`, `necromancer.soul.json`.
    - _Requirements: 4.4, 4.5_
  - [ ] 5.5 `exhume()` returning FileMap + `planWrites(fileMap, existingPaths, {force})`.
    - _Requirements: 4.6_
  - [ ] 5.6 Snapshot test of the full exhumation for the simpleweather fixture.
    - _Requirements: 4.1, 4.2, 4.3, 4.7_
  - [ ] 5.7 Property tests 1 (byte-identical exhume) and 6 (no overwrite).
    - _Requirements: 4.6, 4.7_

- [ ] 6. Drift
  - [ ] 6.1 Implement soul flattening and `drift(stored, repo)` with relapse detection.
    - _Requirements: 5.1, 5.2, 5.3_
  - [ ] 6.2 Property test 5 (drift identity and single-removal).
    - _Requirements: 5.1, 5.3_

- [ ] 7. Checkpoint — run `npm test -w @necromancer/core`; all tests and property tests pass; build emits ESM + d.ts.
