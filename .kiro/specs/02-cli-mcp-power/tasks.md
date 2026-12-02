# Implementation Plan: CLI, MCP server and Kiro power

- [ ] 1. Add `resolveTarget` to core and export it
  - _Requirements: 1.1, 2.1_

- [ ] 2. CLI
  - [ ] 2.1 Scaffold `packages/cli` (commander, picocolors, tsup single-file bundle, bin `necro`).
    - _Requirements: 1.1, 4.1_
  - [ ] 2.2 `autopsy` pretty printer and `--json`.
    - _Requirements: 1.2_
  - [ ] 2.3 `exhume` with `--out` for URLs (writes source + exhumation) and `--force`.
    - _Requirements: 1.3_
  - [ ] 2.4 `drift` with exit codes.
    - _Requirements: 1.4_
  - [ ] 2.5 Property test 7 (exit codes).
    - _Requirements: 1.4_

- [ ] 3. MCP server
  - [ ] 3.1 Scaffold `packages/mcp` with `@modelcontextprotocol/sdk` and zod; stdio transport; stderr logging.
    - _Requirements: 2.6, 4.1_
  - [ ] 3.2 Implement `autopsy`, `exhume`, `explain`, `drift` tools with agent-oriented descriptions.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
  - [ ] 3.3 Integration test: spawn the built server, call `tools/list` and `autopsy` on the simpleweather fixture through the SDK client.
    - _Requirements: 2.1_
  - [ ] 3.4 Property test 8 (invalid inputs never throw).
    - _Requirements: 2.5, 2.6_
  - [ ] 3.5 Enable the workspace server: set `"disabled": false` in `.kiro/settings/mcp.json`, reconnect in Kiro's MCP panel, and confirm the four tools appear.
    - _Requirements: 2.1_

- [ ] 4. Kiro power
  - [ ] 4.1 Write `power/necromancer/plugin.json`, `dev.kiro/INSTRUCTIONS.md`, `skills/resurrect/SKILL.md`.
    - _Requirements: 3.1, 3.2_
  - [ ] 4.2 Write `power/necromancer/mcp.json` per the distribution decision in task 5.
    - _Requirements: 3.2_

- [ ] 5. Distribution
  - [ ] 5.1 Check `npm view necromancer-mcp`; if free and the user has an npm account, publish; otherwise create `GodlyDeveloper1/necromancer-mcp` containing the built bundle and a package.json `bin`.
    - _Requirements: 3.3, 4.1_
  - [ ] 5.2 Import the power in Kiro from GitHub and confirm it activates when the chat says "resurrect this old repo".
    - _Requirements: 3.3_

- [ ] 6. README setup section (≤6 commands, nvm, no Homebrew).
  - _Requirements: 4.2_
