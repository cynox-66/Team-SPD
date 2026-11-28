# Evaluation evidence

All numbers below were measured directly in this session on branch `dev/faultline-service-hardening`. No extrapolated figures, speed-up claims, or token-saving claims are included.

## Measured commands and counts

- **Command**: `npm run build && npm run build:web && node --test dist/tests/*.test.js`
  - **Result**: `100` tests across `16` suites: `100` pass, `0` fail, `0` skipped (`PS04_Before_It_Breaks.xlsx` present at repository root).
  - **Baseline before PR 1** (`origin/main` `63e2aad145d0ba0917fdcc6868af16255e9b5fc6`): `73` tests across `11` suites: `73` pass, `0` fail, `0` skipped.
- **Type check**: `npm run typecheck` (`tsc --noEmit`) — passes with 0 errors.
- **Web bundle size**: `dist/web/index.html` = `651,669` bytes (`636.4 KiB`, under the 10 MiB limit). Contains zero `node:crypto`, zero `"externalized"` warnings, and no `http://` or `https://` URLs other than `http://www.w3.org/2000/svg`.
- **Worst-case snapshot validation timing** (`tests/snapshot-validate.test.ts`): `5,000` invalid components + `50,000` invalid dependencies + `200,000` invalid telemetry + `5,000` invalid changes stopped at the 200-error cap in `0.23 ms` (`truncated=true`).
- **360 unseen tool calls via MCP** (`tests/m4.test.ts` test 4, all 60 services x 6 change types): completed in `60.1 ms` (max single call `3.80 ms`, max payload `7,246` bytes, under the 1 MiB limit).
- **What-if vs verify-first consistency** (`tests/whatif.test.ts`): across the 36 practice changes, `7` changes have non-empty `verify_first` lists (`21` total items); all `21` items matched `compareWhatIf` with `0` mismatches.

## Test families and what each does NOT prove

| Test family | Files | What it checks | What it does NOT prove |
| --- | --- | --- | --- |
| T1 Data & malformed workbooks | `tests/m1.test.ts`, `tests/m1-malformed.test.ts` | Released `PS04_Before_It_Breaks.xlsx` imports cleanly (60 services, 107 edges, 600 telemetry, 36 changes); missing sheets, duplicates, dangling refs, self-loops, bad enums fail with sheet/row. | Does not prove workbook data is complete or accurate to a real system. |
| T2 Regression & CH009 fixture | `tests/m2.test.ts` | All 36 practice outputs match `tests/snapshots/practice-36.snapshot.json`; CH009 matches `fixtures/ch009.result.json`. | Regression snapshot checks consistency against our own baseline, **not** correctness against a hidden jury key. |
| T3 Cross-check | `tests/m2.test.ts` | Exhaustive simple-path DFS agrees with widest-path Dijkstra on all 36 changes x 2 label orders (`72` runs). | Both implementations share our reading of R1–R5; does not settle open questions Q1–Q3. |
| T4–T8 Invariants, cycles, empty, rules, unseen | `tests/m2.test.ts` | Shuffle invariance (20 trials), monotonicity on confirming Uncertain edges, cycle termination (`S042<->S047`, `S032<->S037`, synthetic self-loop), R2 empty range (`19..23`, `22` default), R5 flips (`4` changes, `14` labels), `< 1s` unseen call. | Does not test unseen jury change lists outside the 60 supplied services. |
| T13 Independent hand-check | `tests/handcheck.test.ts`, `tests/expected/CH*.md` | 5 changes (`CH001`, `CH003`, `CH007`, `CH010`, `CH014`) hand-computed by Sakshi match M2 output. | Covers only 5 changes under written, unconfirmed rule assumptions (`docs/10-open-questions.md`). |
| T14 Brief & T11 safety | `tests/m3b.test.ts`, `tests/m3.test.ts` | Byte-exact `fixtures/ch009.brief.txt` reproduction; single-line sanitization of newlines/control chars/HTML/instruction-like strings; zero dangerous HTML sinks in `src/m3`. | Does not evaluate LLM agent comprehension of the brief. |
| T9 / T12 MCP server | `tests/m4.test.ts` | Real stdio MCP lifecycle, read-only annotations, schema lock, `what_if_edge`, `include_owner_plan`, `< 1 MiB` payloads, zero forbidden I/O patterns. | In-process/stdio client tests do not prove Antigravity App UI side-panel rendering. |
| T15 Strict snapshot validation | `tests/snapshot-validate.test.ts` | Shared `validateSnapshotObject` across CLI, MCP, and browser; size/row limits before row scan; `__proto__` safety; CLI/MCP startup refusal on phantom `S999`. | Does not prove semantic validity of custom uploaded maps beyond schema and referential rules. |
| T16 Batch parity | `tests/batch.test.ts` | Byte-for-byte CLI vs `exportPairs` parity on all 36 changes (CSV & JSON), CSV formula-injection prefixing, BOM/quoted commas, `1,001`-row rejection. | Output schema is our assumption (`docs/10` question 4), not an organizer spec. |
| T17 What-if | `tests/whatif.test.ts` | Snapshot immutability (deep-freeze + SHA-256), strength transition errors, 21/21 `verify_first` match. | Hypothetical sensitivity only; not confirmation or mitigation. |
| T18 Owner checklist | `tests/owner-plan.test.ts` | Owner/first-hop grouping, merging, Q1–Q4 rules, control-char sanitization, edge-ID traceability. | Questions only; does not verify actual team contracts or fallbacks. |
| T19 Viewer hardening | `tests/m3-hardening.test.ts` | Pure-TS SHA-256 CH009 fixture guard, 10 MiB upload guard, zero network/storage in file modules, WCAG AA contrast (`>= 4.5:1`), offline single-file HTML check. | Automated checks do not replace manual keyboard/screen-reader testing. |

## What was not tested

- Unseen jury changes or custom workbooks from the organizers (not yet released).
- Antigravity App side-panel rendering on v2.34.0+ (on Dev's App 2.32.1, tools worked over stdio and no side panel rendered).
- Real operating-system clipboard paste across browsers/OSes (only browser fallback code paths exist; manual-copy `<textarea>` fallback is present if clipboard APIs fail).
- Opening `dist/web/index.html` directly via `file://` on another machine (Dev verified the web view over local HTTP).
- Real-world 5,000-service / 50,000-edge / 200,000-telemetry valid snapshots (boundary component count `5,000` and all-invalid `200`-cap stress test were measured; full valid 200k-row runtime was not benchmarked).
