#!/usr/bin/env node
// Faultline MCP server launcher.
// Defaults PS04_SNAPSHOT_PATH to the bundled PS-04 snapshot so the server
// works with zero configuration; an explicit env value or --snapshot flag
// still wins inside the server.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
if (!process.env.PS04_SNAPSHOT_PATH || !process.env.PS04_SNAPSHOT_PATH.trim()) {
  process.env.PS04_SNAPSHOT_PATH = path.join(pkgRoot, 'snapshot.json');
}

await import(path.join(pkgRoot, 'plugins', 'faultline', 'dist', 'src', 'm4', 'cli.mjs'));
