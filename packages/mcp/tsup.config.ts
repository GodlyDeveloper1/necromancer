import { defineConfig } from 'tsup';

// Single-file bundle: runs with plain `node dist/necro.js`, no node_modules needed.
export default defineConfig({
  entry: { "necromancer-mcp": "src/index.ts" },
  format: ['esm'],
  target: 'node20',
  platform: 'node',
  outDir: 'dist',
  clean: true,
  splitting: false,
  noExternal: [/.*/],
  banner: {
    js: "#!/usr/bin/env node\nimport { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
});
