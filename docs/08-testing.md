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

T13 is derived from the original workbook and Rules sheet first, with assumptions written down. Only afterwards is it compared with the fixture or the engine. The fixture is not an answer key.

The only independent correctness test is T13. T2 to T5 show the code is consistent with our reading of the rules, nothing more.
