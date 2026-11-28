# Project status

**PHASE: BUILD (PS-04 "Before It Breaks" — Service Map trust & judge features + Codebase Map core implemented; companion server & GitHub URL scanning planned for PR 3/3).**

| Item | State |
| --- | --- |
| Problem statement | PS-04 ("Before It Breaks"), Team SPD |
| Product name | Faultline |
| Phase | BUILD |
| Implemented | M1 workbook importer & shared strict snapshot validator (`src/m1/`); M2 pure impact engine, verify-first, batch CSV/JSON parity, hypothetical edge what-if (`src/m2/`); Codebase Map core: read-only `ScanFs`, TypeScript 5.9.3 AST extractor/scanner, `faultline.codegraph/1` validator, pure reach/Tarjan-cycles/hubs analysis, CLI (`src/code/`); M3 single-file web workbench (`dist/web/index.html`) with Service map (Load map, Batch, Owner checks, What-if) and Codebase map (built-in sample, Load codegraph.json, focus graph, coverage/cycles/hubs/unresolved) (`src/m3/`); M3b plain-text coding-agent brief & owner checklist (`src/m3b/`); M4 read-only stdio MCP server with `analyse_change`, `get_service_path`, `what_if_edge`, `scan_codebase`, `code_reach`, and `code_overview` (`src/m4/`) |
| Antigravity host check | App 2.32.1: original MCP tools worked over stdio; MCP App side panel did not render. Browser view passed over local HTTP on Dev's machine. Panel in 2.34.0+, real OS clipboard, and `file://` open on another machine are UNVERIFIED. |
| Organizer rule questions | Open (`docs/10-open-questions.md`, `Answers received: (none yet)`). Ready-to-send draft in `docs/organizer-questions-message.md`. |
| Deadline & submission route | UNCONFIRMED by organizers (Dev's notes mention 9 AM Sunday 29 Nov; private repo access & missing LICENSE file also need confirmation). |
| Submission readiness | NOT claimed submission-ready until human checks, organizer questions, AI disclosure confirmation, and rehearsal complete. |
