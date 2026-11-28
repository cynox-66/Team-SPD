# Demo and submission

## What the organizers require (challenge book)
A runnable repo with commit history from the event window, a prototype (local or hosted), a README with setup, evaluation evidence, and disclosure of third-party libraries. Demo is 8 minutes: 1 problem, 1 architecture, 3 live, 1 unseen change, 2 questions.

## Demo steps (8 minutes total)
1. **1 min, problem and value.** Dev's KubeArmor story in one sentence, then say plainly that the PS-04 dataset models services and dependencies, not source files — and Faultline bridges both views without mixing their semantics.
2. **1 min, architecture.** Show the pure impact engine, rule assumptions (`docs/10-open-questions.md`), plain-text coding-agent brief, single-file offline web workbench, optional `127.0.0.1` companion scan server (`npm run serve`), and read-only stdio MCP server (`src/m4/`).
3. **3 min, live.**
   - **Service map (~2 min 15s)**: Open `CH009` in the browser view (static `dist/web/index.html` or `npm run serve`). This is the only supported visual surface: the optional MCP side panel is not implemented. Click `S057` and read its strongest path and `L097` evidence. Toggle the `R5` label-order rule (`Degraded` vs `Uncertain`), noting explicitly that **this rule is our assumption, not an official organizer rule**, and show 4 practice changes / 14 service labels change (`CH009` swaps rank order on 5 affected rows). Run `what-if` on `L097` to see downstream labels update hypothetically, then copy the plain-text brief (or call `analyse_change` via MCP/CLI).
   - **Codebase map (at most 45s — "the same idea on a real repository")**: Switch to **Codebase map** (`npm run serve -- --allow-root .`), show a scan of a public repository (`sindresorhus/ky`) or this local folder, click a top fan-in hub, and inspect backwards change reach (`imported_by`) alongside the persistent `"Static import analysis. This is not a service risk label or an outage prediction."` notice.
4. **1 min, unseen change.** Ask the jury for an unseen service change matching one of the change types the engine supports (`schema_change`, `endpoint_deprecation`, `rate_limit_change`, `retry_timeout_change`, `auth_change`, `deprecation`). Type it into Service mode, inspect paths and cycle termination, and show the batch CSV/JSON export (`npm run analyze -- --batch ...`) for multiple changes together.
5. **2 min, questions.** Prepared answers below.

## Prepared Q&A answers
- **Why services and not files in the PS-04 dataset?** The PS-04 Excel pack has 60 services, 107 edges, 600 telemetry rows, and 36 changes with zero source files. Faultline keeps that dataset isolated in **Service map**, and offers **Codebase map** as a separate JS/TS AST import graph mode.
- **Why are code edges not service risk labels?** Static `import`/`require` edges have no `Hard`/`Soft` strength or `Confirmed`/`Inferred` evidence. Codebase map only reports `imports`, `imported by`, `change reach`, `cycle`, and `hub`.
- **What can the codebase scan NOT see?** Computed dynamic imports (`import(\`./${x}\`)`), bundler/test-runner virtual modules or custom aliases, `import.meta.glob`, DI containers, string-based routing, cross-package workspace `exports` / TS project references, symlinks, `.d.ts`/`.json` edges, and non-JS/TS languages.
- **Which rules are assumptions?** Four organizer questions remain open in `docs/10-open-questions.md`: `R2` `Schema incompatible` first-hop contract type (`Data` default gives 22 empty results out of 19–23 range), `R5` `Degraded` vs `Uncertain` ranking (4 changes / 14 labels), `R5` root inclusion (default `no`), and batch output format (`csv`/`json`).
- **Any token-saving claim?** None. We have not measured LLM token savings and make no claim about them.
- **Why localhost companion server instead of a hosted public site?** A publicly hosted scanner would need a separate hosting account, multi-tenant abuse rate limits, and a privacy policy. `npm run serve` keeps local folders on the user's machine under explicit `--allow-root` directories and downloads only public GitHub repository ZIPs in bounded memory without running repository code.

## Fallback ladder
1. Keep the static browser tab (`dist/web/index.html`) open from the start alongside the served tab (`npm run serve`).
2. If the network fails during live GitHub URL scanning, switch to **Local folder** scan on `.` (`Team-SPD`) or use the built-in 15-file TypeScript sample project (`cg-4b8fc913c1b7`).
3. If the browser UI fails, run `npm run analyze -- --all-36` / `npm run code:reach` from the command line and read the plain-text brief.

## Submission checklist (Dev, as team captain, submits the Google Form; items needing human sign-off)
- [ ] README: what it is, how to run static & served modes, all CLI/MCP commands verified (`README.md`)
- [ ] Evaluation evidence: exact tested counts & unverified gaps (`docs/13-evaluation.md`)
- [ ] Third-party libraries & licences generated cleanly; AI tool use teammate list confirmed by Dev (`README.md`)
- [ ] Commit history verified as honest work from the event window (`RELEASE.md`)
- [ ] Assumptions and open organizer questions listed (`docs/10-open-questions.md`)
- [ ] Demo rehearsed once end to end & manual checks ticked (`docs/manual-checks.md`)
- [ ] Submitted at least one hour before the 9:00 AM Sunday deadline (via the organizers' Google Form)
