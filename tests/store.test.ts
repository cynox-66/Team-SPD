import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SHARE_LIMITS,
  MAX_SHARE_PAYLOAD_BYTES,
  SHARE_INSERT_STATEMENT,
  buildCacheKey,
  checkReadRate,
  checkScanRate,
  createShare,
  decideScanRate,
  getShare,
  hashClientIp,
  isFullCommitSha,
  newShareId,
  normalizeRepo,
  readRateBucketKey,
  scanRateBucketKeys,
  sharePath,
  StoreUnavailableError,
  type Sql,
} from '../src/server/store.js';

interface SqlCall {
  text: string;
  params: readonly unknown[];
}

/** Scripted fake: first matching handler wins; handlers marked `once` are consumed. */
function createFakeSql(
  handlers: Array<{ match: string; rows: Array<Record<string, unknown>>; error?: Error; once?: boolean }>
): { sql: Sql; calls: SqlCall[] } {
  const calls: SqlCall[] = [];
  const sql: Sql = async (text, params = []) => {
    calls.push({ text, params });
    const idx = handlers.findIndex((h) => text.includes(h.match));
    if (idx === -1) {
      throw new Error(`Unexpected query: ${text.slice(0, 80)}`);
    }
    const [handler] = handlers.splice(idx, 1);
    if (!handler.once) handlers.push(handler);
    if (handler.error) throw handler.error;
    return handler.rows;
  };
  return { sql, calls };
}

const SHA = 'a'.repeat(40);
const BASE_INPUT = {
  repo: 'Owner/Some-Repo',
  ref: 'main',
  commitSha: SHA,
  limitsSignature: 'hosted-caps-v1',
  graphJson: '{"schema":"faultline.codegraph/1"}',
  scannerVersion: '0.1.0',
};

describe('share ids', () => {
  it('are 22 url-safe chars and unique', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 1000; i += 1) {
      const id = newShareId();
      assert.match(id, /^[A-Za-z0-9_-]{22}$/);
      ids.add(id);
    }
    assert.equal(ids.size, 1000);
  });

  it('sharePath builds the public path', () => {
    assert.equal(sharePath('abc123_-XY'), '/app/?share=abc123_-XY');
  });
});

describe('cache keys', () => {
  it('accepts only a full 40-hex sha', () => {
    assert.equal(isFullCommitSha(SHA), true);
    assert.equal(isFullCommitSha('main'), false);
    assert.equal(isFullCommitSha(SHA.slice(0, 7)), false);
    assert.equal(isFullCommitSha(SHA.toUpperCase()), false);
    assert.equal(isFullCommitSha(null), false);
    assert.equal(isFullCommitSha(undefined), false);
  });

  it('key includes schema version, normalized repo, commit and limits signature', () => {
    const key = buildCacheKey('Owner/Repo', SHA, 'capsA');
    assert.equal(key, `faultline-share/1|owner/repo|${SHA}|capsA`);
  });

  it('key changes with limits signature and schema version', () => {
    const a = buildCacheKey('o/r', SHA, 'capsA');
    const b = buildCacheKey('o/r', SHA, 'capsB');
    const c = buildCacheKey('o/r', SHA, 'capsA', 'faultline-share/2');
    assert.notEqual(a, b);
    assert.notEqual(a, c);
  });

  it('returns null for moving refs without a resolved commit', () => {
    assert.equal(buildCacheKey('o/r', null, 'capsA'), null);
    assert.equal(buildCacheKey('o/r', 'main', 'capsA'), null);
  });
});

describe('ip hashing and rate buckets', () => {
  it('hashes IPs so raw addresses never reach the store', () => {
    const h = hashClientIp('203.0.113.7', 'salt-1');
    assert.match(h, /^[A-Za-z0-9_-]{32}$/);
    assert.ok(!h.includes('203.0.113.7'));
    assert.notEqual(hashClientIp('203.0.113.7', 'salt-2'), h);
    const keys = scanRateBucketKeys(h, new Date('2026-11-29T00:15:30Z'));
    assert.ok(!JSON.stringify(keys).includes('203.0.113.7'));
  });

  it('bucket keys rotate per minute and per hour (UTC)', () => {
    const h = 'x';
    const a = scanRateBucketKeys(h, new Date('2026-11-29T00:15:00Z'));
    const b = scanRateBucketKeys(h, new Date('2026-11-29T00:16:00Z'));
    const c = scanRateBucketKeys(h, new Date('2026-11-29T01:15:00Z'));
    assert.notEqual(a.ipMinute, b.ipMinute);
    assert.equal(a.ipHour, b.ipHour);
    assert.notEqual(a.ipHour, c.ipHour);
    assert.notEqual(a.globalHour, c.globalHour);
    assert.equal(readRateBucketKey(h, new Date('2026-11-29T00:15:59Z')), readRateBucketKey(h, new Date('2026-11-29T00:15:01Z')));
  });
});

describe('rate decisions', () => {
  const limits = { scanPerIpPerMinute: 3, scanPerIpPerHour: 15, scanGlobalPerHour: 100, readPerIpPerMinute: 120 };
  const now = new Date('2026-11-29T00:15:30Z');

  it('allows when all counters are within limits', () => {
    assert.deepEqual(decideScanRate({ ipMinute: 3, ipHour: 15, globalHour: 100 }, limits, now), { allowed: true });
  });

  it('denies per-IP minute first with seconds until the next minute', () => {
    const d = decideScanRate({ ipMinute: 4, ipHour: 1, globalHour: 1 }, limits, now);
    assert.deepEqual(d, { allowed: false, reason: 'ip_minute', retryAfterSeconds: 30 });
  });

  it('denies per-IP hour with seconds until the next hour', () => {
    const d = decideScanRate({ ipMinute: 1, ipHour: 16, globalHour: 1 }, limits, now);
    assert.deepEqual(d, { allowed: false, reason: 'ip_hour', retryAfterSeconds: 2670 });
  });

  it('denies on the global hour budget', () => {
    const d = decideScanRate({ ipMinute: 1, ipHour: 1, globalHour: 101 }, limits, now);
    assert.deepEqual(d, { allowed: false, reason: 'global_hour', retryAfterSeconds: 2670 });
  });
});

describe('checkScanRate', () => {
  const now = new Date('2026-11-29T00:15:30Z');

  it('increments all three counters in one atomic statement before work', async () => {
    const { sql, calls } = createFakeSql([
      { match: 'INSERT INTO faultline_rate', rows: [{ ip_minute: 1, ip_hour: 5, global_hour: 42 }] },
    ]);
    const d = await checkScanRate(sql, 'iphash', SHARE_LIMITS, now);
    assert.deepEqual(d, { allowed: true });
    assert.equal(calls.length, 1);
    const params = calls[0].params;
    assert.equal(params[0], scanRateBucketKeys('iphash', now).ipMinute);
    assert.equal(params[1], scanRateBucketKeys('iphash', now).ipHour);
    assert.equal(params[2], scanRateBucketKeys('iphash', now).globalHour);
    assert.equal(typeof params[3], 'string'); // rate-row expiry timestamp
  });

  it('denies when any counter crosses its limit', async () => {
    const { sql } = createFakeSql([
      { match: 'INSERT INTO faultline_rate', rows: [{ ip_minute: 1, ip_hour: 1, global_hour: 500 }] },
    ]);
    const d = await checkScanRate(sql, 'iphash', SHARE_LIMITS, now);
    assert.equal(d.allowed, false);
    if (!d.allowed) assert.equal(d.reason, 'global_hour');
  });

  it('fails closed: store errors surface as StoreUnavailableError', async () => {
    const { sql } = createFakeSql([
      { match: 'INSERT INTO faultline_rate', rows: [], error: new Error('connection refused') },
    ]);
    await assert.rejects(() => checkScanRate(sql, 'iphash', SHARE_LIMITS, now), StoreUnavailableError);
  });
});

describe('checkReadRate', () => {
  const now = new Date('2026-11-29T00:15:30Z');

  it('allows reads under the per-minute cap', async () => {
    const { sql } = createFakeSql([{ match: 'INSERT INTO faultline_rate', rows: [{ n: 120 }] }]);
    assert.deepEqual(await checkReadRate(sql, 'iphash', SHARE_LIMITS, now), { allowed: true });
  });

  it('denies reads over the per-minute cap', async () => {
    const { sql } = createFakeSql([{ match: 'INSERT INTO faultline_rate', rows: [{ n: 121 }] }]);
    const d = await checkReadRate(sql, 'iphash', SHARE_LIMITS, now);
    assert.deepEqual(d, { allowed: false, reason: 'read_minute', retryAfterSeconds: 30 });
  });
});

describe('createShare', () => {
  it('refuses oversized payloads without touching the database', async () => {
    const { sql, calls } = createFakeSql([]);
    const big = 'x'.repeat(MAX_SHARE_PAYLOAD_BYTES + 1);
    const r = await createShare(sql, { ...BASE_INPUT, graphJson: big });
    assert.equal(r.status, 'too_large');
    if (r.status === 'too_large') {
      assert.equal(r.payloadBytes, MAX_SHARE_PAYLOAD_BYTES + 1);
      assert.equal(r.maxPayloadBytes, MAX_SHARE_PAYLOAD_BYTES);
    }
    assert.equal(calls.length, 0);
  });

  it('returns a cache hit for the same repo+commit+limits without inserting', async () => {
    const { sql, calls } = createFakeSql([
      { match: 'DELETE FROM faultline_shares WHERE expires_at', rows: [] },
      { match: 'SELECT id FROM faultline_shares WHERE cache_key', rows: [{ id: 'existing-id-1234567890' }] },
    ]);
    const r = await createShare(sql, BASE_INPUT);
    assert.deepEqual(r, { status: 'cache_hit', id: 'existing-id-1234567890', path: '/app/?share=existing-id-1234567890' });
    assert.equal(calls.length, 2); // expired sweep, then lookup
    assert.ok(calls[0].text.includes('DELETE FROM faultline_shares WHERE expires_at'));
  });

  it('inserts then sweeps expired rows and enforces aggregate caps', async () => {
    const { sql, calls } = createFakeSql([
      { match: 'DELETE FROM faultline_shares WHERE expires_at', rows: [] },
      { match: 'SELECT id FROM faultline_shares WHERE cache_key', rows: [] },
      { match: 'INSERT INTO faultline_shares', rows: [{ id: 'new-id-abcdefghij1234' }] },
      { match: 'DELETE FROM faultline_rate WHERE expires_at', rows: [] },
      { match: 'LIMIT GREATEST', rows: [] },
      { match: 't.running - t.payload_bytes <', rows: [] },
    ]);
    const r = await createShare(sql, BASE_INPUT);
    assert.deepEqual(r, { status: 'created', id: 'new-id-abcdefghij1234', path: '/app/?share=new-id-abcdefghij1234' });

    assert.equal(calls.length, 6);
    const insert = calls[2];
    assert.ok(insert.text === SHARE_INSERT_STATEMENT);
    assert.equal(insert.params[1], 'owner/some-repo'); // normalized repo
    assert.equal(insert.params[2], 'main');
    assert.equal(insert.params[3], SHA);
    assert.equal(insert.params[4], `faultline-share/1|owner/some-repo|${SHA}|hosted-caps-v1`);
    assert.equal(insert.params[6], Buffer.byteLength(BASE_INPUT.graphJson, 'utf8'));
    assert.equal(insert.params[8], 'faultline-share/1');
    // expired shares are swept first (unique cache_key index still sees them); caps after the insert
    assert.ok(calls[0].text.includes('DELETE FROM faultline_shares WHERE expires_at'));
    assert.ok(calls[4].text.includes('LIMIT GREATEST'));
    assert.ok(calls[5].text.includes('t.running - t.payload_bytes <'));
  });

  it('skips cache lookup and stores NULL cache key for moving refs', async () => {
    const { sql, calls } = createFakeSql([
      { match: 'DELETE FROM faultline_shares WHERE expires_at', rows: [] },
      { match: 'INSERT INTO faultline_shares', rows: [{ id: 'new-id-abcdefghij1234' }] },
      { match: 'DELETE FROM faultline_rate WHERE expires_at', rows: [] },
      { match: 'LIMIT GREATEST', rows: [] },
      { match: 't.running - t.payload_bytes <', rows: [] },
    ]);
    const r = await createShare(sql, { ...BASE_INPUT, commitSha: null });
    assert.equal(r.status, 'created');
    assert.equal(calls[1].params[3], null); // commit_sha
    assert.equal(calls[1].params[4], null); // cache_key
  });

  it('resolves insert races on the same cache key to the existing row', async () => {
    const { sql } = createFakeSql([
      { match: 'DELETE FROM faultline_shares WHERE expires_at', rows: [], once: true },
      { match: 'SELECT id FROM faultline_shares', rows: [], once: true }, // pre-check: miss
      { match: 'INSERT INTO faultline_shares', rows: [], once: true }, // conflict: DO NOTHING
      { match: 'SELECT id FROM faultline_shares', rows: [{ id: 'winner-id-abcdefghij' }] },
    ]);
    const r = await createShare(sql, BASE_INPUT);
    assert.deepEqual(r, { status: 'cache_hit', id: 'winner-id-abcdefghij', path: '/app/?share=winner-id-abcdefghij' });
  });

  it('does not fail a created share when housekeeping fails', async () => {
    const { sql } = createFakeSql([
      { match: 'DELETE FROM faultline_shares WHERE expires_at', rows: [], once: true },
      { match: 'SELECT id FROM faultline_shares WHERE cache_key', rows: [] },
      { match: 'INSERT INTO faultline_shares', rows: [{ id: 'new-id-abcdefghij1234' }] },
      { match: 'DELETE FROM faultline_rate', rows: [], error: new Error('down') },
      { match: 'LIMIT GREATEST', rows: [] },
      { match: 't.running - t.payload_bytes <', rows: [] },
    ]);
    const r = await createShare(sql, BASE_INPUT);
    assert.equal(r.status, 'created');
  });

  it('wraps database failures in StoreUnavailableError', async () => {
    const { sql } = createFakeSql([
      { match: 'SELECT id FROM faultline_shares WHERE cache_key', rows: [], error: new Error('down') },
    ]);
    await assert.rejects(() => createShare(sql, BASE_INPUT), StoreUnavailableError);
  });
});

describe('getShare', () => {
  it('returns the stored share with provenance', async () => {
    const { sql, calls } = createFakeSql([
      {
        match: 'FROM faultline_shares WHERE id',
        rows: [
          {
            id: 'some-id-abcdefghij1234',
            repo: 'owner/repo',
            ref: 'main',
            commit_sha: SHA,
            scanner_version: '0.1.0',
            schema_version: 'faultline-share/1',
            created_at: '2026-11-29T00:00:00.000Z',
            expires_at: '2026-12-29T00:00:00.000Z',
            payload: { schema: 'faultline.codegraph/1' },
          },
        ],
      },
    ]);
    const s = await getShare(sql, 'some-id-abcdefghij1234');
    assert.ok(s);
    assert.equal(s.repo, 'owner/repo');
    assert.equal(s.commitSha, SHA);
    assert.deepEqual(s.payload, { schema: 'faultline.codegraph/1' });
    assert.ok(calls[0].text.includes('expires_at > now()')); // read-time expiry check
  });

  it('treats missing or expired rows as not found', async () => {
    const { sql } = createFakeSql([{ match: 'FROM faultline_shares WHERE id', rows: [] }]);
    assert.equal(await getShare(sql, 'some-id-abcdefghij1234'), null);
  });

  it('rejects malformed ids without querying', async () => {
    const { sql, calls } = createFakeSql([]);
    assert.equal(await getShare(sql, '../../etc'), null);
    assert.equal(await getShare(sql, 'short'), null);
    assert.equal(calls.length, 0);
  });
});

describe('normalizeRepo', () => {
  it('lowercases and trims', () => {
    assert.equal(normalizeRepo('  Cynox-66/Team-SPD '), 'cynox-66/team-spd');
  });
});
