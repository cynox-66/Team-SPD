import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import {
  MAX_TOOL_RESULT_BYTES,
  MAX_VIEW_HTML_BYTES,
  VIEW_RESOURCE_URI,
} from '../src/m4/handlers.js';
import { createBeforeItBreaksServer } from '../src/m4/server.js';
import type { EngineResult, Snapshot } from '../src/types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

function loadSnapshot(): Snapshot {
  return JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'snapshot.json'), 'utf8')
  ) as Snapshot;
}

function getFirstText(res: unknown): string {
  const items = (res as { content?: Array<{ type: string; text?: string }> })
    .content;
  assert.ok(Array.isArray(items) && items.length > 0);
  assert.equal(items[0].type, 'text');
  return items[0].text ?? '';
}

async function createConnectedClient(snapshot: Snapshot) {
  const server = createBeforeItBreaksServer(snapshot, { repoRoot });
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return { server, client };
}

describe('M4 read-only MCP server (T9, T12)', () => {
  it('exposes exactly two read-only tools and the ui:// MCP App resource', async () => {
    const snapshot = loadSnapshot();
    const { server, client } = await createConnectedClient(snapshot);

    try {
      const toolsRes = await client.listTools();
      assert.equal(toolsRes.tools.length, 2);
      const names = toolsRes.tools.map((t) => t.name).sort();
      assert.deepEqual(names, ['analyse_change', 'get_service_path']);

      for (const tool of toolsRes.tools) {
        assert.equal(tool.annotations?.readOnlyHint, true);
        assert.equal(tool.annotations?.destructiveHint, false);
        assert.equal(
          (tool._meta as Record<string, Record<string, string>> | undefined)?.ui
            ?.resourceUri,
          VIEW_RESOURCE_URI
        );
      }

      const resourcesRes = await client.listResources();
      assert.ok(
        resourcesRes.resources.some((r) => r.uri === VIEW_RESOURCE_URI),
        'Expected ui:// panel resource to be registered'
      );

      const readRes = await client.readResource({ uri: VIEW_RESOURCE_URI });
      assert.equal(readRes.contents.length, 1);
      assert.equal(readRes.contents[0].mimeType, 'text/html;profile=mcp-app');
      const htmlText =
        'text' in readRes.contents[0] ? readRes.contents[0].text : '';
      assert.ok(htmlText.includes('<html'));
      assert.ok(Buffer.byteLength(htmlText, 'utf8') < MAX_VIEW_HTML_BYTES);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });

  it('analyse_change returns CH009 brief byte-for-byte and stays under 1 MiB (T9, T12)', async () => {
    const snapshot = loadSnapshot();
    const expectedBrief = fs.readFileSync(
      path.join(repoRoot, 'fixtures/ch009.brief.txt'),
      'utf8'
    );
    const { server, client } = await createConnectedClient(snapshot);

    try {
      const res = await client.callTool({
        name: 'analyse_change',
        arguments: { change_id: 'CH009' },
      });
      assert.notEqual(res.isError, true);
      assert.equal(getFirstText(res), expectedBrief);

      const structured = res.structuredContent as unknown as EngineResult;
      assert.equal(structured.counts.Degraded, 15);
      assert.equal(structured.counts.Uncertain, 5);
      assert.ok(
        Buffer.byteLength(JSON.stringify(res), 'utf8') < MAX_TOOL_RESULT_BYTES
      );

      // Entrypoint launch with {} must also succeed
      const defaultRes = await client.callTool({
        name: 'analyse_change',
        arguments: {},
      });
      assert.notEqual(defaultRes.isError, true);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });

  it('analyse_change handles typed unseen changes and errors loudly on unknown service', async () => {
    const snapshot = loadSnapshot();
    const { server, client } = await createConnectedClient(snapshot);

    try {
      const unseenRes = await client.callTool({
        name: 'analyse_change',
        arguments: { component_id: 'S017', change_type: 'Unavailable' },
      });
      assert.notEqual(unseenRes.isError, true);
      assert.ok(
        Buffer.byteLength(JSON.stringify(unseenRes), 'utf8') <
          MAX_TOOL_RESULT_BYTES
      );

      const errRes = await client.callTool({
        name: 'analyse_change',
        arguments: { component_id: 'S999', change_type: 'Unavailable' },
      });
      assert.equal(errRes.isError, true);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });

  it('get_service_path returns path + evidence for S057 in CH009 and handles unaffected/unknown services', async () => {
    const snapshot = loadSnapshot();
    const { server, client } = await createConnectedClient(snapshot);

    try {
      const s057Res = await client.callTool({
        name: 'get_service_path',
        arguments: { service_id: 'S057', change_id: 'CH009' },
      });
      assert.notEqual(s057Res.isError, true);
      const text = getFirstText(s057Res);
      assert.match(text, /LABEL: Uncertain \(4 hops\), limiting edge: L097/);
      assert.match(text, /PATH: S006 > S007 > S017 > S052 > S057/);
      assert.match(text, /L097: S052 consumes S017 \(API, Unknown\/Observed\) \[LIMITING\]/);

      const unaffectedRes = await client.callTool({
        name: 'get_service_path',
        arguments: { service_id: 'S001', change_id: 'CH009' },
      });
      assert.notEqual(unaffectedRes.isError, true);
      const unaffectedText = getFirstText(unaffectedRes);
      assert.match(unaffectedText, /no consumers found under the current rules/);
      assert.doesNotMatch(unaffectedText, /\bsafe\b/i);

      const unknownRes = await client.callTool({
        name: 'get_service_path',
        arguments: { service_id: 'S999', change_id: 'CH009' },
      });
      assert.equal(unknownRes.isError, true);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });
});
