// `npm run dev`: rebuild on every change in src/ and restart the server.
import * as esbuild from 'esbuild';
import { spawn } from 'node:child_process';

let child = null;
const restart = () => {
  if (child) child.kill();
  child = spawn(process.execPath, ['--env-file-if-exists=.env', 'dist/server.mjs'], { stdio: 'inherit' });
};

const ctx = await esbuild.context({
  entryPoints: { server: 'src/server.tsx', refresh: 'src/refresh-cli.ts' },
  outdir: 'dist', outExtension: { '.js': '.mjs' }, bundle: true, platform: 'node', format: 'esm',
  target: 'node22', packages: 'external', jsx: 'automatic', jsxImportSource: 'hono/jsx', sourcemap: true,
  logLevel: 'info',
  plugins: [{ name: 'restart', setup(b) { b.onEnd((r) => { if (!r.errors.length) restart(); }); } }],
});
await ctx.watch();
process.on('SIGINT', () => { child?.kill(); process.exit(0); });
