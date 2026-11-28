import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  formatSnapshotErrorSummary,
  SNAPSHOT_LIMITS,
  validateSnapshotObject,
} from '../m1/snapshotValidate.js';
import type { EngineResult, Snapshot } from '../types.js';
import { analyzeImpact, DEFAULT_RULES } from './index.js';

function loadValidatedSnapshot(snapshotPath: string): Snapshot {
  if (!existsSync(snapshotPath)) {
    throw new Error(`Snapshot file not found: ${snapshotPath}`);
  }
  const size = statSync(snapshotPath).size;
  if (size > SNAPSHOT_LIMITS.maxBytes) {
    throw new Error(
      `Invalid snapshot: file size (${size} bytes) exceeds 10 MiB limit (${SNAPSHOT_LIMITS.maxBytes} bytes).`
    );
  }
  const raw = readFileSync(snapshotPath, 'utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`Invalid JSON in snapshot file: ${snapshotPath}`);
  }
  const res = validateSnapshotObject(parsed);
  if (!res.ok) {
    throw new Error(formatSnapshotErrorSummary(res.errors, res.truncated, 20));
  }
  return res.snapshot;
}

function main(): void {
  const args = process.argv.slice(2);
  let snapshotArg: string | undefined;
  const filteredArgs: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--snapshot') {
      if (!args[i + 1]) {
        throw new Error('Missing file path after --snapshot');
      }
      snapshotArg = args[i + 1];
      i += 1;
    } else {
      filteredArgs.push(args[i]);
    }
  }

  const snapshotPath = resolve(
    snapshotArg ?? process.env.PS04_SNAPSHOT_PATH?.trim() ?? 'snapshot.json'
  );
  const snapshot = loadValidatedSnapshot(snapshotPath);

  if (filteredArgs[0] === '--all-36') {
    const results: EngineResult[] = snapshot.changes.map((ch) =>
      analyzeImpact(snapshot, {
        change_id: ch.change_id,
        component_id: ch.component_id,
        change_type: ch.change_type,
        urgency: ch.urgency,
      })
    );

    const outIdx = filteredArgs.indexOf('--write');
    if (outIdx !== -1 && filteredArgs[outIdx + 1]) {
      const outPath = resolve(filteredArgs[outIdx + 1]);
      const payload = {
        _note:
          'T2 regression snapshot for all 36 practice changes under default assumptions (docs/04). Not an official jury answer key.',
        snapshot_id: snapshot.snapshot_id,
        rules: DEFAULT_RULES,
        results,
      };
      writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
      console.log(`Wrote 36-change regression snapshot to ${outPath}`);
    }

    let nonEmpty = 0;
    let totalAffected = 0;
    let totalVerifyFirst = 0;
    for (const r of results) {
      if (r.affected.length > 0) nonEmpty += 1;
      totalAffected += r.affected.length;
      totalVerifyFirst += r.verify_first.length;
      const vfSummary = r.verify_first.map((v) => `${v.edge_id}(${v.score})`).join(', ') || 'none';
      console.log(
        `${r.change.change_id} | ${r.change.component_id} | ${r.change.change_type.padEnd(19)} | ` +
          `affected=${String(r.affected.length).padStart(2)} (H=${r.counts.High}, D=${r.counts.Degraded}, U=${r.counts.Uncertain}) | ` +
          `verify_first=[${vfSummary}]`
      );
    }
    console.log(
      `\nSummary: 36 changes (${nonEmpty} with downstream, ${36 - nonEmpty} empty), ` +
        `total affected rows=${totalAffected}, total verify_first entries=${totalVerifyFirst}`
    );
    return;
  }

  if (filteredArgs.length >= 2) {
    const [component_id, change_type] = filteredArgs;
    const t0 = performance.now();
    const result = analyzeImpact(snapshot, { component_id, change_type });
    const elapsedMs = performance.now() - t0;
    console.log(JSON.stringify(result, null, 2));
    console.error(`Computed in ${elapsedMs.toFixed(3)} ms`);
    return;
  }

  console.error(
    'Usage:\n' +
      '  node dist/src/m2/cli.js [--snapshot <file>] --all-36 [--write tests/snapshots/practice-36.snapshot.json]\n' +
      '  node dist/src/m2/cli.js [--snapshot <file>] <component_id> "<change_type>"'
  );
  process.exit(2);
}

try {
  main();
} catch (err: unknown) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
