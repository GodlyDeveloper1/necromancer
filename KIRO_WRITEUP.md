# How Kiro was used to build Necromancer

Necromancer is about Kiro's spec-driven workflow in two ways: it was built spec-first in Kiro, and what it *produces* is Kiro specs, steering and hooks for repositories that never had them.

## Surface: Kiro IDE

Everything ran in the **Kiro IDE** on an Intel MacBook. The IDE let me keep specs, steering, hooks and the MCP server in view while tasks ran: each spec task opened its own chat session, so the history of what Kiro did per task is kept in `.kiro/specs/*/tasks.meta.json`. I did not use Kiro CLI, Web or Crew for this project.

## Spec-driven development (vs vibe coding)

The project has three specs in `.kiro/specs/`:

| Spec | What it covers | Requirements → properties |
|---|---|---|
| `01-necro-core` | autopsy, soul extraction, exhume, drift | 5 requirement groups, 6 correctness properties |
| `02-cli-mcp-power` | `necro` CLI, MCP server, Kiro power, distribution | 4 groups, 2 properties |
| `03-graveyard-web` | The Graveyard web app + API | 4 groups, 2 properties |

Every task ends with `_Requirements: x.y_`, so each piece of code traces back to an EARS requirement.

**What Kiro executed:** spec 01 tasks 1–4 and the start of task 5 (monorepo scaffold, GitHub tarball adapter with size and file limits, the grimoire of 19 detector rules, the autopsy, the brace-scanner soul extractor, and the requirements/design renderers).

**Honest note:** my Kiro free-tier credits ran out partway through spec 01 task 5. The remaining tasks (rest of exhume, drift, spec 02 and spec 03) were implemented outside Kiro against the *same* specs and tick-boxes, with the same steering rules, and then checked with Kiro's hooks and tests. The specs held up: nothing had to be redesigned, which is the strongest argument I can make for spec-driven work over vibe coding. A vibe-coded start would have left no contract for the second half to follow.

## Steering

`.kiro/steering/`:
- `product.md`, `tech.md`, `structure.md` — `inclusion: always`. Tech steering banned LLM calls inside Necromancer (analysis must be deterministic; Kiro's agent is the intelligence on top via MCP) and required pure functions over an in-memory `VirtualRepo`. Kiro followed both from the first task, which is why every core function is testable without disk or network.
- `design-language.md` — `inclusion: fileMatch` on `web/**`: primaries only, Montserrat, tombstones, the ECG line, no gradients or shadows.
- `necro-voice.md` — `inclusion: manual` (`#necro-voice`) for CLI and copy tone.

Necromancer also **writes steering** into the repos it exhumes, including `soul.md` with `inclusion: always`, so Kiro never forgets the legacy contract while resurrecting.

## Agent hooks

`.kiro/hooks/`:
- **Run core tests on save** (FileSave → command).
- **Grimoire guard** (FileSave on `rules.ts` → agent): every new detector rule must come with a fixture test.
- **Verify after each spec task** (PostTaskExecution → build + test). This hook is what exposed a slow test (a 4,001-file tarball timing out on an older Mac) and a rare property-test failure (a `__proto__` key dropped by the soul serialiser); both were fixed.
- **Necromancer eats its own cooking** (FileSave → agent calling our own `drift` MCP tool on the core package).

Necromancer **generates a hook** for every exhumed repo: `soul-drift.json`, an agent hook that calls the `drift` tool on save, so removing a field users depend on (e.g. `weather.city`) is reported immediately.

## MCP

`packages/mcp` is an MCP server (`@modelcontextprotocol/sdk`, stdio) with four tools written for an agent: `autopsy`, `exhume`, `explain`, `drift`. It is wired into this workspace via `.kiro/settings/mcp.json` and shipped for everyone as `npx -y github:GodlyDeveloper1/necromancer-mcp`. MCP is what lets Kiro reason about dead code without Necromancer shipping its own model: Necromancer supplies evidence and structure, Kiro supplies judgement.

## Property-based testing

Ten correctness properties are written into the three design docs and implemented with **fast-check**: determinism of autopsy and exhume, vitality bounds, evidence-is-real (every finding's evidence is on the cited line), soul round-trip, drift identity and single-removal, never overwriting without `--force`, CLI exit codes, invalid MCP input never throws, zip completeness, GitHub URL validation. Property 4 found a real bug: a generated key named `__proto__` was silently dropped by the soul serialiser.

Necromancer also **generates properties** for the repos it exhumes. For simpleWeather it produced four (payload round-trip, `getAltTemp`, heat index, compass wraparound); the resurrected plugin's tests prove the new code matches the 2013 expressions exactly over thousands of random inputs.

## Kiro power

`power/necromancer` (Agent Plugins format: `plugin.json`, `mcp.json`, `dev.kiro/INSTRUCTIONS.md`, `dev.kiro/steering/legacy-contract.md`, `skills/resurrect/SKILL.md`). It activates on words like *legacy, dead code, resurrect, abandoned, deprecated api* and walks the agent through autopsy → explain → exhume → run tasks → drift alive.

## Custom agents

Not used.

## Pre-existing work

None in this repo; everything was created during the submission period. The demo target `monkeecreate/jquery.simpleWeather` (MIT, © James Fleeting) is third-party legacy code used as the corpse, with its licence kept.
