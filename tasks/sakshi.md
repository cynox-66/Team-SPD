# Sakshi Raghuvanshi (sakshitech04): Independent checker: hand-computed answers, test cases, research notes

Proposed assignment for Dev's review. Dev may change it; the change is made in `docs/06-ownership.md`.

## You own
- Hand-computed expected results for 5 practice changes (our independent test, see `docs/08`)
- Test cases for bad data (`docs/08` T1)
- Recording organizer answers in `docs/10`
- Evaluation evidence for the README: what we tested and what we did not

## Before BUILD starts (do these now)
- Read docs/01, docs/03, docs/04 and docs/08.
- Open the workbook (PS04_Before_It_Breaks.xlsx) and the Rules sheet. Practise tracing one change by hand with CH009 from the workbook rows and the Rules sheet first, and write down every assumption you make. Only after that, compare with `fixtures/ch009.result.json` and report any difference. The fixture is assumption-based, not an answer key. If the workbook is not available to you, say so and do not invent data.

## When STATUS.md says BUILD
- Pick 5 changes that are different: one Unavailable, one Incompatible, one that touches a cycle (S042 with S047 or S032 with S037), one Schema, one with no downstream. Trace each by hand from the workbook rows. Write the expected affected services and labels in `tests/expected/<change_id>.md` once BUILD starts; until then in `docs/` drafts.
- Compare with the engine output as soon as Dev has one. Report every difference to Dev with the rows that cause it. Do not "fix" either side yourself.

## Inputs and outputs
- You receive: Workbook; engine output.
- You deliver: 5 hand-computed results; a list of differences; bad-data test cases; the evaluation section of the README.

## Done means
5 changes hand-checked and compared; every difference explained or sent to Dev.

## Do not
- Do not copy engine output as your expected answer. Your value is that you computed it independently.
- Do not edit another person's area. Ask them or Dev.
- Do not present an assumption as a fact. See `docs/10-open-questions.md`.

## Who you depend on, and who depends on you
See the table in `docs/06-ownership.md`. When you are blocked for more than 20 minutes, tell Dev.

## Working with an AI tool
Your tool reads `AGENTS.md` and `agents/sakshi.md`. Both are made from the same facts as this file.
