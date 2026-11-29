# Faultline

**See what a change could affect before you hand it to an AI.**

Faultline is read-only. You give it a change. It shows what depends on the thing you are changing, the path to each affected part, how sure it is, and what to check first. It never runs your code and it does not predict outages.

It has two maps, and they are kept separate:

| Map | Question it answers | Built from |
| --- | --- | --- |
| Service map | "If I change this service, which other services could be affected?" | The supplied PS-04 dependency table (60 services) |
| Codebase map | "If I change this file, which files import it?" | Static import analysis of JS/TS: it reads the import lines and never runs your code |

Service map results use three official labels. Each service is labelled by the best path to it, and a path is only as strong as its weakest link (rule R5): **High** means every link on that path is hard with confirmed or observed evidence, **Degraded** means the weakest link is soft with confirmed or observed evidence, and **Uncertain** means a link or its evidence is unknown or only inferred, so check it first. The labels are simulated exposure under the stated rules, not probabilities and not outage predictions. Two rule readings are still open questions for the organizers (see Honest limits below).

## Quick start

Try it without installing anything: <https://faultline-team-spd.vercel.app/app/>

Add it to your AI coding tool. You need Node.js 20.19 or later 20.x, or 22.12 or later (the range in `package.json`), and nothing else: the plugin ships prebuilt, so there is no `npm ci` and no build. The bundle was run on Node 20.19.0 and 22.23.5 only.

**From npm (MCP server only):** install the package and point any MCP client at its `faultline` command. The installed package has no runtime dependencies and bundles the PS-04 snapshot, so no setup is needed; set `FAULTLINE_ALLOWED_ROOTS` to enable the codebase scan tools on one folder.

```sh
npm install -g team-spd-faultline

# Claude Code
claude mcp add faultline -- faultline
# Codex
codex mcp add faultline -- faultline
# Any MCP client: run `faultline` (or `npx team-spd-faultline`) as a stdio server
```

**Claude Code (no clone needed):** run `/plugin marketplace add cynox-66/Team-SPD`, then `/plugin install faultline@team-spd`.

For the other tools, clone once:

```sh
git clone --depth 1 https://github.com/cynox-66/Team-SPD.git faultline
```

| Tool | Command | Status |
| --- | --- | --- |
| Claude Code | the two commands above, or `/plugin marketplace add ./faultline` after cloning | Installed from the GitHub branch in a clean profile and the MCP server connected, with Claude Code 2.1.332. A model tool call was not run. |
| Antigravity | `agy plugin validate --strict ./faultline/plugins/faultline` then `agy plugin install ./faultline/plugins/faultline` | Antigravity CLI 1.5.19: validation passes and the install adds 1 skill and 1 MCP server. Not tested: the Antigravity App or IDE, and a live tool call (needs a Google sign-in). Installing from a GitHub URL is untested. |
| Codex | `codex mcp add faultline -- node "$PWD/faultline/plugins/faultline/dist/src/m4/cli.mjs"` | Config entry created with Codex 0.172.0. A live tool call was not run. |
| Any MCP client | Run `node faultline/plugins/faultline/dist/src/m4/cli.mjs` as a stdio server | Smoke-tested from an empty folder: 6 tools listed, a change analysed, a folder scanned. |

The plugin includes a short skill that tells the agent when to call each tool and how to word the results. A skill is only instructions. The tools come from the MCP server in the same plugin.

### Scanning your own folders

The plugin starts with no folder allowed. The service map tools work, but `scan_codebase` refuses, and `code_reach` and `code_overview` need the graph id that `scan_codebase` returns, so the codebase tools cannot be used until a folder is allowed. To let the codebase tools read one folder, add a server entry that sets `FAULTLINE_ALLOWED_ROOTS` (replace the two paths).

**Use one entry where you can.** The scan entry below runs the same server as the plugin, so it already has all six tools. If you also keep the plugin installed, your host lists every tool twice (once per server). For scanning, either use only the scan entry and disable or uninstall the plugin's server, or keep the plugin for the service map and accept the duplicates.

```sh
# Claude Code
claude mcp add faultline-scan --scope user -e FAULTLINE_ALLOWED_ROOTS=/path/to/project -- node /path/to/faultline/plugins/faultline/dist/src/m4/cli.mjs
# Antigravity
agy mcp add -e FAULTLINE_ALLOWED_ROOTS=/path/to/project faultline-scan node /path/to/faultline/plugins/faultline/dist/src/m4/cli.mjs
# Codex
codex mcp add --env FAULTLINE_ALLOWED_ROOTS=/path/to/project faultline-scan -- node /path/to/faultline/plugins/faultline/dist/src/m4/cli.mjs
```

Checked: each command writes the entry (Claude Code and Antigravity CLI with `mcp list`, Codex in `config.toml`), Claude Code connects to it, and the server scanned a folder through `FAULTLINE_ALLOWED_ROOTS` in the smoke test. Nothing is written to disk by Faultline.

### Third-party notices

The bundled server (`plugins/faultline/dist/src/m4/cli.mjs`) contains code from 9 npm packages (MIT, BSD-3-Clause, ISC and Apache-2.0). Their versions, licenses and notice texts are in `plugins/faultline/THIRD_PARTY_LICENSES.md`, generated by `npm run build:plugin` from the packages actually bundled. This covers only third-party code. It does not add a license for Faultline's own code.

To rebuild the bundle after changing source, run `npm run build:plugin` and commit the result. `npm test` fails if the committed bundle no longer matches the source.

### What you get back

Ask your agent: "Analyse change CH009 and tell me what to test next." The brief includes the affected services by label and path, a VERIFY FIRST list of uncertain links, a **TEST NEXT** list (for example, "replay old and new message versions and check the consumer still accepts or safely rejects them"), and a closing line that this is simulated exposure, not an outage prediction. TEST NEXT lines come from the contract types in the data. They are suggestions to check, and passing one does not show a change is safe.

## Technical details

Faultline is Team SPD's Innovedam 2026 entry for problem statement PS-04 ("Before It Breaks"). It has two separate read-only modes: **Service map**, which models change risk exposure across the supplied 60-service PS-04 dependency table, and **Codebase map**, which builds a static JS/TS file import graph (`faultline.codegraph/1`) using TypeScript 5.9.3 without running repository code. Every edge in Codebase map shows plain file-to-file imports and backwards change reach, never service risk labels or outage predictions. The same single-file web view works completely offline (`dist/web/index.html`) or served locally via `npm run serve` (`127.0.0.1`) to scan an allow-listed folder or public GitHub repository URL.

## Two map types: what each means and does NOT mean

1. **Service map (`PS-04 dependency table`)**:
   - Computes affected downstream services, risk labels (`High`, `Degraded`, `Uncertain`), strongest paths, limiting edges, hypothetical edge what-if sensitivity, owner contract check questions, batch CSV/JSON exports, and a plain-text coding-agent brief across the supplied PS-04 snapshot (60 services, 107 dependencies, 600 telemetry rows, 36 practice changes, or a validated uploaded snapshot).
   - **Not an outage predictor (Rule R6)**: All labels represent simulated risk exposure under the active rule assumptions, never real production outage predictions.
   - **"No consumers found under the current rules" never means "safe"**: An empty result means no downstream consumer matched under the active dependency table and rule settings.
   - **No source-code claims**: The PS-04 workbook contains no source files or tests; evidence text is treated strictly as untrusted data.

2. **Codebase map (`Static JS/TS import analysis`)**:
   - **Static import analysis. This is not a service risk label or an outage prediction.** Edges point `importer -> imported` (`from -> to`), and change reach walks backwards (`imported_by`) across local JS/TS files.
   - **JavaScript / TypeScript only**: Scans `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.mjs`, `.cjs`. Does **not** execute scanned code and never runs `npm install` or build scripts.
   - **What scans do NOT follow**: computed dynamic imports (`import(\`./${name}.js\`)`), bundler or test-runner aliases/virtual modules (Vite/Webpack/Jest/Vitest), `import.meta.glob`, plugin registries/DI containers, cross-package workspace `exports`, TypeScript project `references` (listed in `config.project_references_not_followed`), symlinks (skipped and counted), `.d.ts`/`.json` imports as graph edges, and non-JS/TS languages.

- **No token-saving claims**: We have not measured AI token savings and make no claim about them.
- **MCP side panel not implemented**: The optional MCP Apps side-panel bridge (`@modelcontextprotocol/ext-apps@1.7.5`) is not implemented (dropped at the bundle gate); standalone browser views and CLI/MCP plain-text outputs are the supported surfaces.

## Static vs Served mode

Faultline runs the exact same web view (`dist/web/index.html`) in two ways:

1. **STATIC**: Open `dist/web/index.html` directly (`file://`). Works fully offline. **Service map** loads the built-in PS-04 snapshot or a user-selected `.json` snapshot. **Codebase map** loads the built-in 15-file sample or a `codegraph.json` produced by `npm run scan` or `scan_codebase`. No scanning happens from the static page; the **GitHub URL** and **Local folder** scan controls stay visible and disabled with: `"Needs the local companion server: run npm run serve."`
2. **SERVED**: `npm run serve` starts a local companion server bound strictly to `127.0.0.1` on your machine. It serves the same page and adds scanning of an allow-listed local folder (`--allow-root <dir>` or `FAULTLINE_ALLOWED_ROOTS`) and of a public GitHub URL (up to 50 MiB archive / 200 MiB unzip budget in an isolated worker). It is **not** a hosted website; public hosting would require a separate deployment decision (hosting account, abuse limits, privacy statement).

## Requirements

- **Node.js**: `^20.19.0 || >=22.12.0` (declared in `package.json` `engines.node`; required by Vite `8.4.0` in `devDependencies`; verified on Node `v20.20.2` and npm `10.8.2`).
- **npm**: bundled with Node.js.

## Setup, build, and run

```sh
npm ci
npm run typecheck
npm run build
npm run build:web
```

1. **Static single-file web view (offline)**:
   - Open `dist/web/index.html` directly in a browser (or serve `dist/web/` locally over HTTP).
   - Includes **Load map (.json)** / **Load codegraph.json** with drag-and-drop validation in the browser (files never leave your machine), **Help / limits**, Batch & Owner checks, and What-if comparisons.

2. **Served mode companion server (`npm run serve`)**:
   ```sh
   # Start localhost companion server (127.0.0.1 only) allowing local scans inside "." plus public GitHub URLs
   npm run serve -- --allow-root .
   ```
   Opens on `http://127.0.0.1:4173` (or pass `--port <n>`). To run without any local folder access (public GitHub URL scans only), omit `--allow-root`.

3. **Service map CLI and batch parity (`npm run analyze`)**:
   ```sh
   # Run all 36 practice changes against snapshot.json
   npm run analyze -- --all-36

   # Analyse one unseen typed change
   npm run analyze -- S006 "Event incompatible"

   # Batch analysis from CSV or JSON (outputs CSV or JSON; see docs/03-data-contract.md)
   npm run analyze -- --batch <path/to/changes.csv> --format csv --out <path/to/out.csv>
   npm run analyze -- --batch <path/to/changes.json> --format json
   ```

4. **Workbook import (`npm run snapshot`)**:
   ```sh
   npm run snapshot -- PS04_Before_It_Breaks.xlsx snapshot.json
   ```

5. **Codebase map CLI (`npm run scan`, `npm run code:reach`, `npm run code:overview`)**:
   ```sh
   # Scan a local JS/TS project folder (prints coverage summary; add --out codegraph.json to write)
   npm run scan -- fixtures/code/sample-project

   # Inspect change reach (imported_by) or forward imports for one file
   npm run code:reach -- fixtures/code/sample.codegraph.json src/core/config.ts --depth 2

   # Print coverage summary, import cycles, and top fan-in/fan-out hubs
   npm run code:overview -- fixtures/code/sample.codegraph.json --top 10
   ```

6. **Read-only MCP server (`npm run mcp`)**:
   ```sh
   npm run mcp
   ```
   Exposes six read-only tools: three Service map tools (`analyse_change`, `get_service_path`, `what_if_edge`) and three Codebase map text tools (`scan_codebase`, `code_reach`, `code_overview`). Example stdio host configuration (replace placeholders with your local absolute paths):

   ```json
   {
     "mcpServers": {
       "before-it-breaks": {
         "command": "<ABS_PATH_TO_NODE>",
         "args": ["<ABS_PATH_TO_REPO>/dist/src/m4/cli.js"],
         "env": {
           "PS04_SNAPSHOT_PATH": "<ABS_PATH_TO_REPO>/snapshot.json",
           "PS04_VIEW_HTML": "<ABS_PATH_TO_REPO>/dist/web/index.html",
           "FAULTLINE_ALLOWED_ROOTS": "<ABS_PATH_TO_REPO>"
         }
       }
     }
   }
   ```
   See [docs/12-code-map.md](docs/12-code-map.md) and [src/m4/README.md](src/m4/README.md) for Codebase map and MCP details.

## Test and verification commands

```sh
# Build and run all unit & integration tests
npm test

# Full release verification gate: typecheck, build, build:web, tests, bundle check, licence allow-list check
npm run verify

# Optional golden test against a local checkout of sindresorhus/ky
FAULTLINE_GOLDEN_KY=/path/to/local/ky node --test dist/tests/code-golden-ky.test.js
```

See [docs/13-evaluation.md](docs/13-evaluation.md) for measured counts, test families (`T1`–`T29`), what each test does not prove, and what was not tested, and [docs/manual-checks.md](docs/manual-checks.md) for human pre-submission checks.

## Repository layout

- `src/core/` — Map session provenance types, server session builders, and pure-TS SHA-256 helper (`mapSession.ts`)
- `src/m1/` — Workbook importer (`importWorkbook.ts`, `xlsxReader.ts`) and shared strict validator (`snapshotValidate.ts`, `validate.ts`)
- `src/m2/` — Deterministic impact engine (`engine.ts`), verify-first (`verifyFirst.ts`), hypothetical what-if (`whatif.ts`), batch parser/exporter (`batch.ts`), CLI (`cli.ts`)
- `src/code/` — Read-only `ScanFs`, TypeScript `5.9.3` AST extractor/scanner, `faultline.codegraph/1` validator, Tarjan cycles / reach / hubs analysis, shared `allowedRoots` policy, CLI (`cli.ts`)
- `src/server/` — `127.0.0.1` companion HTTP server (`server.ts`, `cli.ts`), worker-thread isolation (`worker.ts`), bounded lazy ZIP reader & `ZipScanFs` (`zipReader.ts`, `zipFs.ts`), SSRF connect-time checked GitHub archive fetcher (`github.ts`), notice framing (`notices.ts`)
- `src/m3/` — Single-file browser workbench (`main.ts`, `controller.ts`, `codeMode.ts`, `codeGraphModel.ts`, `scanPanel.ts`, `serverClient.ts`, `helpDialog.ts`, `graphModel.ts`, `graphView.ts`, `mapLoader.ts`, `contrast.ts`, `briefAdapter.ts`, `evidenceText.ts`)
- `src/m3b/` — Plain-text coding-agent brief (`brief.ts`) and owner contract checklist (`ownerPlan.ts`)
- `src/m4/` — Read-only stdio MCP server (`server.ts`, `handlers.ts`, `whatifTool.ts`, `codeTools.ts`, `cli.ts`)
- `scripts/` — Verification & release helpers (`verify.mjs`, `check-bundle.mjs`, `licenses.mjs`, `measure-scan.mjs`, `manual-github-scan.mjs`)
- `tests/` — Automated test suites (`T1`–`T29`), hand-check expectations (`tests/expected/`), and 36-change regression snapshot (`tests/snapshots/`)
- `fixtures/` — CH009 example result/brief and reproducible 15-file TypeScript sample project & codegraph
- `docs/` — Product, architecture, data contract, rules, testing matrix (`08`), demo script (`09`), open organizer questions (`10`), codebase map (`12`), evaluation evidence (`13`), manual checks (`manual-checks.md`)
- `RELEASE.md` — Final human release checklist before tagging or submitting

## Honest limits and open questions

- **Open organizer questions**: Four rule and output-format questions remain unanswered in [docs/10-open-questions.md](docs/10-open-questions.md) (`Answers received: (none yet)`): `R2` `Schema incompatible` first-hop mapping (`19..23` empty results; `22` under default `Data`), `R5` `Degraded` vs `Uncertain` ranking (`4` changes and `14` labels depend on it), `R5` root inclusion in `affected`, and expected output pair format.
- **Host & browser verification**: On Dev's machine (Antigravity App `2.32.1`), `analyse_change` and `get_service_path` worked from stdio while the MCP App side panel did not render. PR 3 verified static (`127.0.0.1:4175`) and served (`127.0.0.1:4174`) views in Playwright Chromium (`0` console/CSP errors; the 390px control sizes are listed in `docs/13-evaluation.md`). Unverified: MCP App side-panel rendering in App `2.34.0` or later (optional bridge removed), real OS clipboard paste across environments, opening `dist/web/index.html` directly from `file://` across browsers, very large repositories, and workspace/project-reference monorepos.
- **Batch export format**: Both CSV and JSON batch exports are **our assumption** (`docs/10-open-questions.md` question 4). In CSV exports only, cells starting with `=`, `+`, `-`, `@`, tab, or CR are prefixed with `'` to prevent spreadsheet formula injection (which changes literal cell text in CSV).
- **Deadline, visibility & licence**: Final submission is due 9:00 AM sharp on Sunday 29 Nov 2026 IST through the organizers' Google Form, submitted by Dev Jaiswal (team captain) (source: the organizer schedule message Dev forwarded on 27 Nov 2026); the form link itself is not in the repo. Repository `cynox-66/Team-SPD` was made public on `2026-11-29` (it was `PRIVATE` on `2026-11-28`), and no `LICENSE` file is currently in the repository.

## Third-party libraries

Locked versions are read from `package-lock.json` and licences from each installed `node_modules/<pkg>/package.json`. Regenerate this table with `node scripts/licenses.mjs` (or validate against the licence allow-list with `node scripts/licenses.mjs --check`). Node.js built-in modules (`node:crypto`, `node:fs`, `node:path`, `node:url`, `node:child_process` (only `scripts/verify.mjs`; not used by the runtime in `dist/src`), `node:perf_hooks`, `node:http`, `node:https`, `node:dns`, `node:net`, `node:zlib`, `node:worker_threads`, `node:test`, `node:assert`) are also used.

| Package | Kind | Locked version | Licence (`package.json`) | Notes |
| --- | --- | --- | --- | --- |
| `@modelcontextprotocol/sdk` | runtime | `1.32.2` | `MIT` | MCP server and stdio/in-memory transports |
| `cytoscape` | runtime | `3.35.0` | `MIT` | Interactive dependency and focus import graph rendering |
| `jszip` | runtime | `3.10.2` | `(MIT OR GPL-3.0-or-later)` | Used under MIT (reading .xlsx zip archives in M1 & building zips in tests) |
| `typescript` | runtime | `5.9.3` | `Apache-2.0` | TypeScript compiler (`tsc`) and static JS/TS AST extractor (exact pin) |
| `zod` | runtime | `4.6.7` | `MIT` | MCP tool input schema definitions |
| `@types/cytoscape` | dev | `3.21.9` | `MIT` | TypeScript declarations for Cytoscape |
| `@types/node` | dev | `20.19.43` | `MIT` | TypeScript declarations for Node.js built-ins |
| `exceljs` | dev | `4.4.0` | `MIT` | Test fixture workbook generation in M1 tests |
| `tsx` | dev | `4.23.15` | `MIT` | TypeScript execution helper (dev) |
| `vite` | dev | `8.4.0` | `MIT` | Browser bundler (`engines.node: ^20.19.0 || >=22.12.0`) |
| `vite-plugin-singlefile` | dev | `2.3.4` | `MIT` | Inlines JS/CSS into single `dist/web/index.html` |

`npm audit` summary (observed `2026-11-28`; do not run `npm audit fix --force` and do not downgrade `exceljs`):

```text
# npm audit report

uuid  <11.1.1
Severity: moderate
uuid: Missing buffer bounds check in v3/v5/v6 when buf is provided - https://github.com/advisories/GHSA-w5hq-g745-h8pq
fix available via `npm audit fix --force`
Will install exceljs@3.4.0, which is a breaking change
node_modules/uuid
  exceljs  >=3.5.0
  Depends on vulnerable versions of uuid
  node_modules/exceljs

2 moderate severity vulnerabilities
```

No runtime dependency has reported advisories; `exceljs` is dev-only (used by M1 tests).

## How AI tools were used

- Repository tool instruction files present in the repo: `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, and `agents/*.md`.
- Antigravity assisted with implementing and testing the pull requests in this series at Dev Jaiswal's direction.
- ChatGPT was used for planning, at Dev Jaiswal's direction.
- Instinct (an AI assistant) was used for research, independent review of the pull requests, and the final review repairs, at Dev Jaiswal's direction.
- Dev Jaiswal confirmed on 29 Nov 2026 that these three tools (Antigravity, ChatGPT, Instinct) are the AI tools used, with no others.
