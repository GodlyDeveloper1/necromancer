/** Necromancer MCP server (stdio). stdout is the protocol; logs go to stderr. */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { NECROMANCER_VERSION } from '@necromancer/core';
import { autopsyTool, descriptions, driftTool, exhumeTool, explainTool, schemas } from './tools.js';

const server = new McpServer({ name: 'necromancer', version: NECROMANCER_VERSION });

server.registerTool('autopsy', { title: 'Autopsy', description: descriptions.autopsy, inputSchema: schemas.autopsy.shape }, (args) => autopsyTool(args));
server.registerTool('exhume', { title: 'Exhume', description: descriptions.exhume, inputSchema: schemas.exhume.shape }, (args) => exhumeTool(args));
server.registerTool('explain', { title: 'Explain', description: descriptions.explain, inputSchema: schemas.explain.shape }, (args) => explainTool(args));
server.registerTool('drift', { title: 'Drift', description: descriptions.drift, inputSchema: schemas.drift.shape }, (args) => driftTool(args));

await server.connect(new StdioServerTransport());
console.error(`necromancer-mcp ${NECROMANCER_VERSION} ready (cwd ${process.cwd()})`);
