# Design: CLI, MCP server and Kiro power

## Packages

```
packages/cli/src/index.ts      commander program, bin "necro" -> dist/necro.js
packages/mcp/src/server.ts     McpServer + StdioServerTransport -> dist/necromancer-mcp.js
power/necromancer/             plugin.json, mcp.json, dev.kiro/INSTRUCTIONS.md, skills/resurrect/SKILL.md
```

`resolveTarget(target)` (shared, in core): if it starts with `https://github.com/` → `fromGitHub`, else → `fromDisk(path.resolve(target))`.

## MCP server

```ts
const server = new McpServer({ name: 'necromancer', version: '0.1.0' });
server.registerTool('autopsy', { description: 'Diagnose why a repo no longer runs…', inputSchema: { target: z.string() } }, handler);
// exhume, explain, drift likewise
await server.connect(new StdioServerTransport());
```
Every handler returns `{ content: [{ type: 'text', text: summary }, { type: 'text', text: JSON.stringify(data, null, 2) }] }`. Errors return `isError: true`. Logs go to stderr only (stdout is the protocol).

Tool descriptions are written for the agent: they say *when* to call the tool ("Call autopsy first when the user opens an old, broken or undocumented repo").

## Workspace MCP config (dogfooding, this repo)

`.kiro/settings/mcp.json` points at `packages/mcp/dist/necromancer-mcp.js` with `disabled: true` until task 3 is done; then flip to `false`.

## Power layout

```
power/necromancer/
├── plugin.json
├── mcp.json            -> { "mcpServers": { "necromancer": { "type": "stdio", "command": "npx", "args": ["-y", "github:GodlyDeveloper1/necromancer-mcp"] } } }
├── dev.kiro/INSTRUCTIONS.md
└── skills/resurrect/SKILL.md
```

Distribution of the server for the power: publish the built single-file bundle to a tiny public repo `GodlyDeveloper1/necromancer-mcp` (package.json with `bin`) **or** to npm as `necromancer-mcp` if the name is free. `npx -y github:owner/repo` works with no npm account. Task 5 decides by checking `npm view necromancer-mcp`.

## CLI output example

```
Here lies jquery.simpleWeather. 2012–2018. A simple jQuery plugin to display current weather data.
Vitality  ▓▓░░░░░░░░  0/100
✝ FATAL  Yahoo YQL shut down (2019)           jquery.simpleWeather.js:24
✝ FATAL  Gulp 3 task dependency arrays        gulpfile.js:20
⚠ GRAVE  Script loaded over http://           index.html:9
~ HAUNT  jQuery 2.0.2                         index.html:52
Cause of death: Yahoo YQL shut down (2019-01-03)
```

## Correctness properties
- **Property 7 — Exit codes.** For any Drift, `exitCode(d)` is 0 iff alive, 1 iff drifting, 2 iff relapsed. _Validates: 1.4_
- **Property 8 — Tool input validation.** For any JSON value that is not `{ target: string }`, the autopsy tool returns `isError: true` and never throws. _Validates: 2.5, 2.6_
