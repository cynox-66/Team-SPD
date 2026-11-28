import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import type { EngineResult, Snapshot } from '../types.js';
import { analyzeImpact, DEFAULT_RULES } from './index.js';

function main(): void {
  const args = process.argv.slice(2);
  const snapshotPath = resolve('snapshot.json');
  const snapshot: Snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'));

  if (args[0] === '--all-36') {
    const results: EngineResult[] = snapshot.changes.map((ch) =>
      analyzeImpact(snapshot, {
        change_id: ch.change_id,
        component_id: ch.component_id,
        change_type: ch.change_type,
        urgency: ch.urgency,
      })
    );

    const outIdx = args.indexOf('--write');
    if (outIdx !== -1 && args[outIdx + 1]) {
      const outPath = resolve(args[outIdx + 1]);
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

  if (args.length >= 2) {
    const [component_id, change_type] = args;
    const t0 = performance.now();
    const result = analyzeImpact(snapshot, { component_id, change_type });
    const elapsedMs = performance.now() - t0;
    console.log(JSON.stringify(result, null, 2));
    console.error(`Computed in ${elapsedMs.toFixed(3)} ms`);
    return;
  }

  console.error(
    'Usage:\n' +
      '  node dist/src/m2/cli.js --all-36 [--write tests/snapshots/practice-36.snapshot.json]\n' +
      '  node dist/src/m2/cli.js <component_id> "<change_type>"'
  );
  process.exit(2);
}

main();
