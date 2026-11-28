#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const steps = [
  { name: 'typecheck', cmd: 'npm', args: ['run', 'typecheck'] },
  { name: 'build', cmd: 'npm', args: ['run', 'build'] },
  { name: 'build:web', cmd: 'npm', args: ['run', 'build:web'] },
  { name: 'tests', cmd: process.execPath, args: ['--test', ...fs.readdirSync(path.resolve('dist/tests')).filter((f) => f.endsWith('.test.js')).sort().map((f) => path.join('dist/tests', f))] },
  { name: 'check-bundle', cmd: process.execPath, args: ['scripts/check-bundle.mjs'] },
  { name: 'licenses', cmd: process.execPath, args: ['scripts/licenses.mjs', '--check'] },
];

function runStep(name, cmd, args) {
  console.log(`\n==> [verify] ${name}`);
  const res = spawnSync(cmd, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  if (res.status !== 0) {
    console.error(`\nverify FAILED at step "${name}" (exit ${res.status ?? 1}).`);
    process.exit(res.status ?? 1);
  }
  return res.stdout ?? '';
}

runStep(steps[0].name, steps[0].cmd, steps[0].args);
runStep(steps[1].name, steps[1].cmd, steps[1].args);
runStep(steps[2].name, steps[2].cmd, steps[2].args);

const testFiles = fs
  .readdirSync(path.resolve('dist/tests'))
  .filter((f) => f.endsWith('.test.js'))
  .sort()
  .map((f) => path.join('dist/tests', f));
const testOut = runStep('tests', process.execPath, ['--test', ...testFiles]);
const bundleOut = runStep('check-bundle', process.execPath, ['scripts/check-bundle.mjs']);
const licenseOut = runStep('licenses', process.execPath, ['scripts/licenses.mjs', '--check']);

const countMatch = (label) => {
  const re = new RegExp(`[#ℹ]\\s+${label}\\s+(\\d+)`);
  const m = re.exec(testOut);
  return m ? m[1] : '?';
};

const bundleLine = bundleOut.trim().split('\n').pop() ?? '';
const licenseLine = licenseOut.trim().split('\n').pop() ?? '';

console.log('\n==================== VERIFY SUMMARY ====================');
console.log(`Node: ${process.version}`);
console.log(
  `Tests: ${countMatch('tests')} total (${countMatch('suites')} suites) | pass=${countMatch('pass')} | fail=${countMatch('fail')} | skipped=${countMatch('skipped')}`
);
console.log(`Bundle: ${bundleLine}`);
console.log(`Licenses: ${licenseLine}`);
console.log('verify PASS: all 6 checks completed without failure.');
console.log('========================================================');
