---
inclusion: always
---

# Repository structure

```
necromancer/
├── .kiro/                     # specs, steering, hooks, MCP settings (never gitignored)
├── packages/
│   ├── core/                  # @necromancer/core — pure analysis + generation
│   │   ├── src/
│   │   │   ├── repo/          # VirtualRepo type, fromDisk, fromGitHub adapters
│   │   │   ├── grimoire/      # rules.ts — every detector rule as data
│   │   │   ├── autopsy/       # runAutopsy(repo) -> Autopsy
│   │   │   ├── soul/          # extractSoul(repo) -> Soul
│   │   │   ├── exhume/        # renderSpec/renderSteering/renderHooks -> FileMap
│   │   │   ├── drift/         # diffSoul(old, new) -> Drift
│   │   │   └── index.ts
│   │   └── test/              # *.test.ts and *.property.test.ts, fixtures/
│   ├── cli/                   # `necro` binary (commander)
│   └── mcp/                   # MCP stdio server exposing autopsy/exhume/explain/drift
├── power/
│   └── necromancer/           # Kiro power: plugin.json, mcp.json, dev.kiro/, skills/resurrect/
├── web/                       # The Graveyard (Vite + TS) + api/autopsy.ts (Vercel function)
├── demo/                      # demo script, recorded outputs, screenshots for README
├── LICENSE                    # MIT
└── README.md
```

## Naming
- Domain words are part of the API: `autopsy`, `finding`, `causeOfDeath`, `soul`, `exhume`, `drift`, `epitaph`. Use them consistently in code, CLI, MCP tool names and UI.
- Severity levels: `fatal` (stops the project running), `grave` (will break soon / insecure), `haunting` (smell, outdated).
- Rule ids are kebab-case and stable: `dead-host:yql`, `build:gulp3-array-deps`, `insecure:http-script`.

## Where things go
- New detector → add a rule object in `packages/core/src/grimoire/rules.ts` plus a fixture test. Never hard-code detection in autopsy logic.
- Shared types → `packages/core/src/types.ts`; other packages import from `@necromancer/core`.
