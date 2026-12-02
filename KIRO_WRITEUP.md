# How Kiro built Necromancer

> Fill each section with what actually happened. Specific is persuasive: name the task, paste the prompt, include one screenshot per section in `demo/`.

## Surfaces: IDE vs CLI vs Web vs Crew
- **IDE** — where Necromancer was built: specs, supervised then autopilot task execution, hooks, MCP panel. _(what worked, one example)_
- **CLI** — _(if used: which step, why the terminal suited it)_
- **Web / Crew** — _(used or not, and why)_

## Spec-driven development vs vibe coding
- Three specs (`01-necro-core`, `02-cli-mcp-power`, `03-graveyard-web`) drove the build; every task traces to EARS requirements.
- Where I vibe-coded instead: _(e.g. early ECG animation prototype)_ and why spec mode was better for the engine.
- **The twist:** Necromancer *generates* specs. Kiro's spec format is both how this tool was built and what it produces for other people's repos.

## Steering
- `product`, `tech`, `structure` always on; `design-language` loads only for `web/**` (fileMatch); `necro-voice` is manual (`#necro-voice`) for copy. _(example where steering stopped a wrong turn)_
- Necromancer writes steering into target repos too, including `soul.md` (always included) so Kiro never forgets the legacy contract.

## Agent hooks
- *Run core tests on save* (FileSave, command), *Grimoire guard* (FileSave, agent: forces a test for every new rule), *Verify after each spec task* (PostTaskExecution), *Necromancer eats its own cooking* (agent hook calling our own MCP drift tool).
- Generated for targets: `soul-drift.json` — catches contract breaks on save. _(screenshot from the demo)_

## MCP
- Our own MCP server (`autopsy`, `exhume`, `explain`, `drift`) is how Kiro's agent reasons about dead code without us shipping an LLM. _(what this made possible that was impossible otherwise)_

## Property-based testing
- 10 correctness properties across the specs (determinism, vitality bounds, evidence-is-real, soul round-trip, drift identity, no-overwrite, exit codes, input validation, zip completeness, URL validation), implemented with fast-check. _(a bug a property test found)_

## Kiro powers
- `power/necromancer` bundles the MCP server + `resurrect` skill; activates on "legacy", "dead code", "resurrect"… _(screenshot of import)_

## Custom agents
- _(if you create one, e.g. a "coroner" agent limited to read-only tools + necromancer MCP; otherwise say not used)_

## Pre-existing work disclosure
- Demo target `monkeecreate/jquery.simpleWeather` (MIT, © James Fleeting) is third-party legacy code used as the corpse; its licence is retained in the fork and fixtures. Everything in this repo was created during the submission period. Planning, specs and steering were drafted with AI assistance and refined and executed in Kiro.
