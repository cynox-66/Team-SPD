// Builds the prebuilt plugin bundle in plugins/faultline/ (stdio MCP server plus the data it reads).
// Zero source changes: resolveDefaultRepoRoot() treats a path containing /dist/ as <root>/dist/src/m4,
// so the layout below makes the plugin folder its own "repo root".
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'plugins', 'faultline');
const serverDir = path.join(out, 'dist', 'src', 'm4');

fs.rmSync(path.join(out, 'dist'), { recursive: true, force: true });
await build({
  root,
  configFile: false,
  logLevel: 'warn',
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: path.join(root, 'src', 'm4', 'cli.ts'),
    outDir: serverDir,
    emptyOutDir: true,
    minify: true,
    target: 'node20',
    rollupOptions: { output: { format: 'es', entryFileNames: 'cli.mjs', codeSplitting: false } },
  },
});
fs.copyFileSync(path.join(root, 'snapshot.json'), path.join(out, 'snapshot.json'));
const kb = (f) => Math.round(fs.statSync(f).size / 1024);
console.log(`plugin bundle: cli.mjs ${kb(path.join(serverDir, 'cli.mjs'))} KB, snapshot.json ${kb(path.join(out, 'snapshot.json'))} KB`);
