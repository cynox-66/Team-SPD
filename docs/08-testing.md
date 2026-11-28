# Test matrix

| Id | Test | Owner |
| --- | --- | --- |
| T1 Data | The released workbook passes validation. A copy with a non-blank unknown value, a duplicate id or a missing service fails loudly with the row. | Sakshi writes cases, Dev implements |
| T2 Regression | All 36 practice outputs saved as a snapshot to catch accidental change. This is not a claim of correctness. | Dev |
| T3 Cross-check | A second implementation that enumerates all simple paths agrees on all 36 changes and both label orders. | Dev |
| T4 Invariants | Shuffled rows give the same output. Confirming an edge never lowers a label. | Dev |
| T5 Cycles | CH009 reaches S042 and S047 and ends. A synthetic cycle with a self-loop ends. | Dev |
| T6 Empty | Changes with no downstream show "no consumers found under the current rules", never "safe". | Gauransh, Dev |
| T7 Rules | Flipping label order changes 4 changes and 14 labels. Schema mapping changes the count of empty results (19 to 23). | Dev |
| T8 Unseen | A typed change on any service returns in under one second. Measure it. | Dev |
| T9 Hosts | Browser at phone and desktop widths. MCP basic host. Antigravity App side panel (if available). Text brief identical everywhere. | Gauransh, Satvik, Dev |
| T10 Offline | The local engine and view work with the network off. This does not cover a cloud coding agent or the first load of a hosted page. | Gauransh |
| T11 Safety | Evidence text containing HTML or instruction-like words shows as plain text and never enters the brief as an instruction. | Satvik, Gauransh |
| T12 Limits | View HTML under 10 MiB; tool result under 1 MiB. | Satvik |
| T13 Hand-check | 5 changes computed by hand by Sakshi match the engine, or each difference is explained. | Sakshi |
| T14 Fixture | Brief generator reproduces `fixtures/ch009.brief.txt` from `fixtures/ch009.result.json`. | Satvik |
| T15 Strict snapshot validation | `validateSnapshotObject` validates `snapshot.json`, enforces row/byte limits before row iteration, rejects phantom services, bogus enums, duplicate IDs, self-loops, wrong JSON types, and `__proto__` keys safely across CLI, MCP server, and browser loader (`tests/snapshot-validate.test.ts`). Does NOT prove semantic truth of a custom snapshot's dependencies. | Dev |
| T16 Batch parity | `parseBatchInput`, `runBatch`, and `exportPairs` match `node dist/src/m2/cli.js --batch` byte for byte on all 36 changes in CSV and JSON, handle error rows without aborting, block CSV formula injection, and reject >1,000 rows (`tests/batch.test.ts`). Does NOT prove our CSV/JSON export schema matches an unannounced organizer format (docs/10 Q4). | Dev |
| T17 What-if invariants | `compareWhatIf` never mutates input snapshot, enforces strength/uncertainty rules, and matches `verify_first` across all 21 items in the 36 practice changes (`tests/whatif.test.ts`). Does NOT prove an edge's true runtime strength or substitute for owner verification. | Dev |
| T18 Owner checklist safety | `buildOwnerPlan` and `formatOwnerPlan` group by owner and first-hop edge, separate Q1/Q2/Q3/Q4 strictly from stored fields, keep untrusted text on single lines, and never claim the root change applies to intermediate hops (`tests/owner-plan.test.ts`). Does NOT verify real team ownership or actual fallback behavior. | Dev |
| T19 Viewer map loading & offline bundle | Pure-TS SHA-256 fixture guard blocks CH009 fixture fallback on uploaded maps, `parseAndValidateUploadedMap` enforces 10 MiB cap before parse, CSS pairs meet WCAG AA (>=4.5:1), and `dist/web/index.html` is <10 MiB with zero `node:crypto`, zero externalized warnings, and only `http://www.w3.org/2000/svg` (`tests/m3-hardening.test.ts`). Does NOT replace real browser visual inspection or real OS clipboard testing. | Dev |

T13 is derived from the original workbook and Rules sheet first, with assumptions written down. Only afterwards is it compared with the fixture or the engine. The fixture is not an answer key.

The only independent correctness test is T13. T2 to T5 and T15 to T19 show the code is consistent with our reading of the rules and contracts, nothing more.
