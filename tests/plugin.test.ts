import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const plug = path.join(repoRoot, 'plugins', 'faultline');
const readJson = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));

describe('prebuilt plugin bundle (plugins/faultline)', () => {
  it('has valid manifests and matching versions', () => {
    const ag = readJson(path.join(plug, 'plugin.json'));
    const cl = readJson(path.join(plug, '.claude-plugin', 'plugin.json'));
    const mk = readJson(path.join(repoRoot, '.claude-plugin', 'marketplace.json'));
    assert.equal(ag.name, 'faultline');
    assert.equal(cl.name, 'faultline');
    assert.equal(ag.version, cl.version);
    assert.equal(mk.plugins[0].source, './plugins/faultline');
    assert.ok(fs.existsSync(path.join(plug, ag.logo)));
    for (const f of ['mcp_config.json', 'claude-mcp.json']) {
      const cfg = readJson(path.join(plug, f));
      assert.equal(cfg.mcpServers.faultline.command, 'node');
      assert.match(cfg.mcpServers.faultline.args[0], /\/dist\/src\/m4\/cli\.mjs$/);
    }
  });

  it('ships the skill with the same text for Antigravity/Claude and Codex', () => {
    const a = fs.readFileSync(path.join(plug, 'skills', 'faultline', 'SKILL.md'), 'utf8');
    const b = fs.readFileSync(path.join(repoRoot, '.agents', 'skills', 'faultline', 'SKILL.md'), 'utf8');
    assert.equal(a, b);
    assert.match(a, /^---\nname: faultline\ndescription: /);
    assert.match(a, /Never say a change is safe/);
  });

  it('runs from a folder with no node_modules and lists the six tools', async (t) => {
    const cli = path.join(plug, 'dist', 'src', 'm4', 'cli.mjs');
    if (!fs.existsSync(cli)) return t.skip('run npm run build:plugin first');
    const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR ?? '/tmp'), 'fl-plugin-'));
    fs.cpSync(plug, path.join(tmp, 'faultline'), { recursive: true });
    const child = spawn(process.execPath, [path.join(tmp, 'faultline', 'dist', 'src', 'm4', 'cli.mjs')], {
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: tmp,
      env: { PATH: process.env.PATH ?? '' },
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    const send = (o: unknown) => child.stdin.write(JSON.stringify(o) + '\n');
    send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'analyse_change', arguments: { change_id: 'CH009' } } });
    const deadline = Date.now() + 20000;
    while (!out.includes('"id":3') && Date.now() < deadline) await new Promise((r) => setTimeout(r, 100));
    child.kill();
    fs.rmSync(tmp, { recursive: true, force: true });
    for (const n of ['analyse_change', 'get_service_path', 'what_if_edge', 'scan_codebase', 'code_reach', 'code_overview']) {
      assert.ok(out.includes(`"${n}"`), `tool ${n} listed`);
    }
    assert.ok(out.includes('TEST NEXT'), 'bundle includes the current brief generator');
  });
});
