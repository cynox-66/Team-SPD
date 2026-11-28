import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { loadSnapshotFromFile } from './handlers.js';
import { createBeforeItBreaksServer } from './server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');

function resolveSnapshotPath(argv: string[]): string {
  const flagIndex = argv.indexOf('--snapshot');
  if (flagIndex !== -1 && argv[flagIndex + 1]) {
    return path.resolve(argv[flagIndex + 1]);
  }
  if (process.env.PS04_SNAPSHOT_PATH) {
    return path.resolve(process.env.PS04_SNAPSHOT_PATH);
  }
  return path.join(repoRoot, 'snapshot.json');
}

async function main(): Promise<void> {
  const snapshotPath = resolveSnapshotPath(process.argv.slice(2));
  const snapshot = loadSnapshotFromFile(snapshotPath);
  const server = createBeforeItBreaksServer(snapshot, { repoRoot });
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('MCP server failed to start:', err);
  process.exit(1);
});
