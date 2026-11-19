// Bundles the TypeScript/JSX server for Node. `node scripts/build.mjs --watch` rebuilds on change.
import * as esbuild from 'esbuild';

const options = {
  entryPoints: { server: 'src/server.tsx', refresh: 'src/refresh-cli.ts' },
  outdir: 'dist',
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  jsx: 'automatic',
  jsxImportSource: 'hono/jsx',
  sourcemap: true,
  logLevel: 'info',
};

if (process.argv.includes('--watch')) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
