# NECROMANCER

**Bring dead code back to life, the Kiro way.**

Kiro shines on spec-driven projects, but most code in the world has no specs: abandoned repos whose APIs shut down and whose build tools no longer install. Necromancer points at a dead repo, performs an **autopsy** (every reason it no longer runs, with file and line evidence), captures its **soul** (the public contract its users depend on), and **exhumes** a full Kiro project: `.kiro/specs/resurrection/` requirements, design and tasks, steering docs, and a drift hook. Then Kiro executes the tasks until the project runs again, and the hook makes sure the soul survives.

Built for **Kiroween 2026 — Resurrection category.**

- The Graveyard (web app): _URL after deploy_
- Demo video: _YouTube link_
- Kiro power: `power/necromancer` (Kiro → Powers → Add Custom Power → Import power from GitHub)

## Surfaces
| Surface | What it does |
|---|---|
| `packages/core` | Autopsy, soul extraction, spec exhumation, drift. Deterministic, no LLM key. |
| `packages/cli` | `necro autopsy | exhume | drift <path-or-github-url>` |
| `packages/mcp` | MCP server with `autopsy`, `exhume`, `explain`, `drift` tools for Kiro's agent |
| `power/necromancer` | Kiro power bundling the MCP server and a `resurrect` skill |
| `web` | The Graveyard: paste a GitHub URL, download the generated `.kiro` folder |

## Setup (macOS, nvm, no Homebrew)
```bash
git clone https://github.com/GodlyDeveloper1/necromancer && cd necromancer
nvm install && nvm use
npm install
npm run build
npm test
node packages/cli/dist/necro.js autopsy https://github.com/monkeecreate/jquery.simpleWeather
```

## How Kiro built this
See [KIRO_WRITEUP.md](KIRO_WRITEUP.md) and the `.kiro/` folder: three specs, five steering docs, four hooks and a workspace MCP server.

## License
MIT
