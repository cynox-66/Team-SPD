#!/usr/bin/env node
// Builds the static output for the hosted site into public/:
//   /            site/index.html     /setup  site/setup.html
//   /site.css, /site.js              /app/   dist/web/index.html (the workbench, unchanged)
// Run after `npm run build:web`. Fails loudly if an input is missing.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const out = path.join(root, 'public');
const inputs = [
  ['site/index.html', 'index.html'],
  ['site/setup.html', 'setup.html'],
  ['site/site.css', 'site.css'],
  ['site/site.js', 'site.js'],
  ['dist/web/index.html', 'app/index.html'],
];

for (const [src] of inputs) {
  if (!fs.existsSync(path.join(root, src))) {
    console.error(`compose-site: missing input ${src}`);
    process.exit(1);
  }
}
fs.rmSync(out, { recursive: true, force: true });
for (const [src, dest] of inputs) {
  const to = path.join(out, dest);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(path.join(root, src), to);
}
console.log(`compose-site: wrote ${inputs.length} files to public/`);
