---
inclusion: always
---

# Product: Necromancer

**One line:** Necromancer brings dead code back to life, the Kiro way. Point it at an abandoned repo and it performs an autopsy, writes the Kiro specs the project never had, and hands Kiro a task list that resurrects it.

## The problem we solve (for Kiro itself)

Kiro is at its best on spec-driven projects. But almost all code in the world has no specs: old, undocumented, abandoned repos whose APIs shut down, whose build tools no longer install, and whose authors moved on. Today a Kiro user who opens such a repo starts from a blank chat. Necromancer is the on-ramp that turns *any* legacy repo into a spec-driven Kiro project in under a minute.

## Who uses it

- Developers who inherit or rediscover a dead project (their own old side project, a client's legacy app, a library they depend on that went quiet).
- Teams evaluating whether an abandoned open-source dependency is worth reviving.

## What it produces (inside the *target* repo)

1. `NECROMANCER.md` — the **death certificate**: cause of death, time of death, every fatal finding with file and line evidence.
2. `.kiro/specs/resurrection/requirements.md | design.md | tasks.md` — reverse-engineered Kiro spec, EARS requirements, correctness properties, ordered tasks.
3. `.kiro/steering/` — `product.md`, `tech.md`, `structure.md`, and `soul.md` (the legacy contract: the public API the old project promised its users).
4. `necromancer.soul.json` — machine-readable legacy contract used for drift detection.
5. `.kiro/hooks/soul-drift.json` — hook that re-checks the soul on every save so the resurrection never breaks what users depended on.

## Surfaces

- **Core library** (`packages/core`): autopsy, soul extraction, exhume (spec writer), drift.
- **CLI** (`packages/cli`): `necro autopsy|exhume|drift <path-or-github-url>`.
- **MCP server** (`packages/mcp`): tools `autopsy`, `exhume`, `explain`, `drift` for Kiro's agent.
- **Kiro power** (`power/necromancer`): one-click install of the MCP server + a `resurrect` skill + steering.
- **The Graveyard** (`web/`): public web app. Paste a GitHub URL, watch the autopsy, download the generated `.kiro` folder as a zip.

## Principles

- **Deterministic first.** Autopsy and spec generation work with no LLM key. Kiro's own agent is the intelligence that refines specs and executes tasks.
- **Evidence or it didn't happen.** Every finding cites file, line and the matching text.
- **Preserve the soul.** A resurrection may change everything inside, but the public contract stays the same unless a requirement says otherwise.
- **Halloween voice, serious engineering.** Copy is playful (autopsy, soul, exhume, epitaph); behaviour is boring, tested and correct.

## Demo target

`monkeecreate/jquery.simpleWeather` (MIT, last real release 2016). It died when Yahoo shut down YQL and Yahoo Weather, its icons on `s.yimg.com` vanished, its demo loads jQuery and Bootstrap over plain `http://`, and its `gulpfile.js` uses the Gulp 3 array-dependency syntax that Gulp 4+ rejects. Necromancer resurrects it onto Open-Meteo (free, no key), ES modules, Vite and Vitest while keeping the `$.simpleWeather({ location, unit, success, error })` contract and the `weather` object's fields.
