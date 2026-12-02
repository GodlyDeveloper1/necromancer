---
inclusion: always
---

# Tech stack and rules

## Runtime and tooling
- Node.js **20 LTS** (installed with nvm on an Intel Mac, no Homebrew). Never require Homebrew, Docker, Python or global installs.
- **npm workspaces** (no pnpm/yarn). Root `package.json` has `"workspaces": ["packages/*", "web"]`.
- TypeScript 5, `"strict": true`, ES modules everywhere (`"type": "module"`).
- Build libraries with `tsup` (ESM + d.ts). Web uses Vite.
- Tests: **Vitest** + **fast-check** for property-based tests. Every correctness property in a design doc gets a `*.property.test.ts`.
- Lint/format: Prettier defaults, no ESLint config fights.

## Libraries allowed
- `@modelcontextprotocol/sdk` + `zod` for the MCP server.
- `tar` (node-tar) for reading GitHub tarballs in memory.
- `commander` for the CLI, `picocolors` for terminal colour.
- `gsap` (with ScrollTrigger) for web animation, `jszip` for the download.
- Anything else: ask first, prefer the platform.

## Hard rules
- **No LLM calls inside Necromancer.** Analysis is deterministic (rules + regex + AST-light heuristics). Kiro's agent does the reasoning on top via MCP.
- No secrets in the repo. The only network calls are: `codeload.github.com` (tarballs), `api.github.com` (repo metadata, unauthenticated, handle 403 rate limits gracefully), `registry.npmjs.org` (optional dependency age).
- Pure functions in `packages/core` take a `VirtualRepo` (`{ files: Map<path, string>, meta }`) so they are testable without disk or network. I/O lives in thin adapters (`fromDisk`, `fromGitHub`).
- Every finding includes `file`, `line`, `evidence` (max 160 chars) and a `cure`.
- Generated Markdown must be stable: same input → byte-identical output (sort keys, no timestamps except `meta.analysedAt` in the death certificate header).
- Files under 300 KB and with text extensions only are analysed; skip `node_modules`, `bower_components`, `vendor`, `dist`, minified files (`*.min.js`) except to note their presence.

## Commit style
- Conventional commits (`feat(core): soul extraction`). One spec task per commit where practical.
- Never add AI attribution lines (no `Co-Authored-By`, no session links) to commits.
