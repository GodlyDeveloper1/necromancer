# NECROMANCER

**Bring dead code back to life, the Kiro way.**

Kiro shines on spec-driven projects, but most code in the world has no specs: abandoned repos whose APIs were switched off and whose build tools no longer install. Necromancer points at a dead repo and:

1. **Autopsy** — finds every reason it no longer runs (shut-down APIs, dead CDNs, broken build tools, insecure includes), each with file, line, evidence and a cure, and names the cause of death.
2. **Soul** — records the public contract its users depend on: entry points, option defaults, every field its callbacks return, DOM hooks.
3. **Exhume** — writes the Kiro project it never had: `.kiro/specs/resurrection/` (EARS requirements, design with correctness properties, ordered tasks), steering (including `soul.md`), a soul-drift hook, `NECROMANCER.md` (death certificate) and `necromancer.soul.json`.
4. **Drift** — after every change, checks the soul is intact and no dead dependency has crept back: `alive`, `drifting` or `relapsed`.

Built for **Kiroween 2026, Resurrection category.**

- **The Graveyard** (web app): _Vercel URL_
- **Demo video:** _YouTube URL_
- **Resurrected demo:** [GodlyDeveloper1/jquery.simpleWeather](https://github.com/GodlyDeveloper1/jquery.simpleWeather) — dead since Yahoo retired YQL in 2019, alive again on Open-Meteo with its v3 API intact.

## Surfaces

| Surface | What it does |
|---|---|
| `packages/core` | Autopsy, soul extraction, exhume, drift. Deterministic, no LLM key, 131 tests incl. property-based. |
| `packages/cli` | `necro autopsy | exhume | drift <path-or-github-url>` (single-file bundle) |
| `packages/mcp` | MCP server with `autopsy`, `exhume`, `explain`, `drift` tools for Kiro's agent |
| `power/necromancer` | Kiro power: MCP server + `resurrect` skill + legacy-contract steering |
| `web` | The Graveyard: paste a GitHub URL, see the autopsy, download the generated `.kiro` folder |

## Quick start (macOS/Linux, Node 20 via nvm)

```bash
git clone https://github.com/GodlyDeveloper1/necromancer && cd necromancer
nvm install && nvm use
npm install && npm run build && npm test
node packages/cli/dist/necro.js autopsy https://github.com/monkeecreate/jquery.simpleWeather
node packages/cli/dist/necro.js exhume https://github.com/monkeecreate/jquery.simpleWeather --out ./corpse
```

### Use it inside Kiro

- **Power:** Kiro → Powers → Add Custom Power → Import power from GitHub → this repo, folder `power/necromancer`.
- **Or plain MCP** (`.kiro/settings/mcp.json`):
  ```json
  { "mcpServers": { "necromancer": { "command": "npx", "args": ["-y", "github:GodlyDeveloper1/necromancer-mcp"] } } }
  ```
  Then: *"This repo is dead. Use necromancer to autopsy it and exhume it."*

## How it was built

See [KIRO_WRITEUP.md](KIRO_WRITEUP.md) and the `.kiro/` folder: three specs, five steering docs, four hooks and a workspace MCP server.

## License

MIT © 2026 Oladokun Olumide. The demo corpse `jquery.simpleWeather` is MIT © James Fleeting.
