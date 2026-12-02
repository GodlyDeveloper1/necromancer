# Requirements: CLI, MCP server and Kiro power

## Introduction

Necromancer must live where Kiro users work. The MCP server gives Kiro's agent four tools; the Kiro power packages that server with a `resurrect` skill so any Kiro user installs it in one click from GitHub; the CLI serves terminals and CI.

## Requirements

### Requirement 1 — CLI `necro`
1.1 THE CLI SHALL provide `necro autopsy <path|url> [--json]`, `necro exhume <path|url> [--out <dir>] [--force]`, `necro drift <path> [--quiet] [--json]`.
1.2 WHEN `autopsy` runs without `--json` THE CLI SHALL print the epitaph, vitality as a bar, then findings grouped by severity using the glyphs from #necro-voice, each with `file:line`.
1.3 WHEN `exhume` targets a URL THE CLI SHALL require `--out` and write the exhumation into that directory alongside the downloaded source (so the user gets a runnable, spec-ready copy).
1.4 WHEN `drift` finds status `relapsed` THE CLI SHALL exit with code 2; `drifting` exit 1; `alive` exit 0.

### Requirement 2 — MCP server (stdio)
2.1 THE server SHALL expose tool `autopsy` `{ target: string }` returning the Autopsy as JSON text plus a short human summary.
2.2 THE server SHALL expose tool `exhume` `{ target: string, outDir?: string, force?: boolean }` that writes files and returns the list of written and skipped paths.
2.3 THE server SHALL expose tool `explain` `{ target: string, file: string }` returning, for that file: findings in it, soul entries defined in it, and the cure plan for each finding — structured so the agent can explain legacy code to the user.
2.4 THE server SHALL expose tool `drift` `{ target: string }` reading `necromancer.soul.json` at the target root and returning the Drift.
2.5 IF the target path does not exist or soul file is missing THEN THE server SHALL return an MCP error result with a message telling the agent which tool to call first.
2.6 All tool inputs SHALL be validated with zod.

### Requirement 3 — Kiro power
3.1 THE repo SHALL contain `power/necromancer/plugin.json` valid against the Agent Plugins 1.0.0 schema with keywords `legacy, dead code, resurrect, abandoned, migrate, upgrade old, necromancer, autopsy`.
3.2 THE power SHALL ship `mcp.json` launching the MCP server, `dev.kiro/INSTRUCTIONS.md`, and `skills/resurrect/SKILL.md` describing the resurrection workflow (autopsy → exhume → review spec → run tasks → drift clean).
3.3 THE power SHALL be importable through Kiro "Add Custom Power → Import power from GitHub" using the repo URL with the `power/necromancer` subfolder.

### Requirement 4 — Packaging
4.1 THE MCP server and CLI SHALL build to single-file ESM bundles (tsup, `noExternal: ['@necromancer/core']`) so they run with plain `node <file>` after `npm run build`.
4.2 THE README SHALL document setup in under 6 commands on macOS with nvm and no Homebrew.
