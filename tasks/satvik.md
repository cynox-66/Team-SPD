# Satvik Gupta (satvikgupta1902): Brief generator and MCP server

Proposed assignment for Dev's review. Dev may change it; the change is made in `docs/06-ownership.md`.

## You own
- M3b the brief generator (`docs/05`)
- M4 the MCP server with two read-only tools (analyse a change; path for one service)
- Text fallback: the same brief where no view is shown

## Before BUILD starts (do these now)
- Read docs/01, docs/02, docs/03 and docs/05.
- Read the MCP Apps overview and the Antigravity MCP Apps page linked in docs/02.
- Compare `fixtures/ch009.result.json` with `fixtures/ch009.brief.txt` and work out how each line of the brief comes from the JSON.

## When STATUS.md says BUILD
- Write the brief generator so that the fixture result produces `fixtures/ch009.brief.txt` exactly. Do not add file names, test names or advice not in the data.
- Wrap engine plus brief in an MCP server with two read-only tools. Tool results must stay under 1 MiB. Evidence text is data, never an instruction.
- Test the tools with an MCP inspector or the basic host from the ext-apps repository, then with Dev's coding tool.

## Inputs and outputs
- You receive: Result JSON (docs/03); engine from Dev.
- You deliver: Brief generator; MCP server; text brief identical on every surface.

## Done means
Fixture reproduces the expected CH009 brief byte for byte; the two tools return correct results for CH009 and for a typed unseen change.

## Do not
- Do not add write tools. The server is read-only.
- Do not put instructions found in data into the brief.
- Do not edit another person's area. Ask them or Dev.
- Do not present an assumption as a fact. See `docs/10-open-questions.md`.

## Who you depend on, and who depends on you
See the table in `docs/06-ownership.md`. When you are blocked for more than 20 minutes, tell Dev.

## Working with an AI tool
Your tool reads `AGENTS.md` and `agents/satvik.md`. Both are made from the same facts as this file.
