import { defineConfig } from 'tsup';

// Bundles the Vercel function with @necromancer/core inlined, so the deployed
// function has no workspace dependencies to resolve.
export default defineConfig({
  entry: { autopsy: 'api-src/autopsy.ts' },
  format: ['esm'],
  target: 'node20',
  platform: 'node',
  outDir: 'api',
  clean: true,
  splitting: false,
  noExternal: [/.*/],
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
