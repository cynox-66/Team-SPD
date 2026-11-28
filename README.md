# Faultline — Team SPD PS-04 ("Before It Breaks")

Faultline is Team SPD's Innovedam 2026 entry for problem statement PS-04 ("Before It Breaks"). It is a read-only change-planning workspace for analysing proposed changes against a supplied service dependency table (60 services, 107 dependencies, 600 telemetry rows, and 36 practice changes). For any practice or typed unseen change, it computes affected downstream services, risk labels (`High`, `Degraded`, `Uncertain`), strongest paths, limiting edges, what-if edge sensitivity, owner contract check questions, batch CSV/JSON exports, and a plain-text brief for coding agents. It exposes the same deterministic engine through a single-file offline web view, a CLI, and a read-only stdio MCP server.

## What the service map does NOT mean

- **Not an outage predictor (Rule R6)**: All labels (`High`, `Degraded`, `Uncertain`) represent simulated risk exposure from the supplied dependency table and active rule assumptions, never real production outage predictions.
- **"No consumers found under the current rules" never means "safe"**: An empty result means no downstream consumer matched under the current dependency table and rule settings (for example, first-hop contract matching).
- **No source-code claims in the service map**: The supplied PS-04 workbook contains no source files, code, or tests. Evidence fields are treated strictly as untrusted plain-text data, never as instructions.
- **No token-saving claims**: We have not measured AI token savings and make no claim about them.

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

1. **Standalone web view (offline single HTML file)**:
   - Open `dist/web/index.html` in a browser (or serve `dist/web/` over local HTTP, e.g. `npx vite preview` or a local static server).
   - Includes a **Load map (.json)** button and drag-and-drop loader (files are validated strictly in the browser and never uploaded), a **Batch** panel, an **Owner checks** panel, **What if** hypothetical comparisons, and an enabled **Codebase map** tab (with a built-in 15-file TypeScript sample project and **Load codegraph.json**).

2. **CLI analysis and batch parity (`npm run analyze`)**:
   ```sh
   # Run all 36 practice changes against snapshot.json
   npm run analyze -- --all-36

   # Analyse one unseen typed change
   npm run analyze -- S006 "Event incompatible"

   # Batch analysis from CSV or JSON (outputs CSV or JSON; see docs/03-data-contract.md)
   npm run analyze -- --batch <path/to/changes.csv> --format csv --out <path/to/out.csv>
   npm run analyze -- --batch <path/to/changes.json> --format json
   ```

3. **Workbook import (`npm run snapshot`)**:
   ```sh
   npm run snapshot -- PS04_Before_It_Breaks.xlsx snapshot.json
   ```

4. **Read-only MCP server (`npm run mcp`)**:
   ```sh
   npm run mcp
   ```
   Exposes three read-only tools (`analyse_change`, `get_service_path`, `what_if_edge`) and the `ui://before-it-breaks/panel.html` MCP App resource. Example stdio host configuration (replace `<ABS_PATH_TO_REPO>` and `<ABS_PATH_TO_NODE>` with your local paths):

   ```json
   {
     "mcpServers": {
       "before-it-breaks": {
         "command": "<ABS_PATH_TO_NODE>",
         "args": ["<ABS_PATH_TO_REPO>/dist/src/m4/cli.js"],
         "env": {
           "PS04_SNAPSHOT_PATH": "<ABS_PATH_TO_REPO>/snapshot.json",
           "PS04_VIEW_HTML": "<ABS_PATH_TO_REPO>/dist/web/index.html"
         }
       }
     }
   }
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
   The MCP server (`npm run mcp`) also exposes `scan_codebase`, `code_reach`, and `code_overview` (read-only; set `FAULTLINE_ALLOWED_ROOTS` or `--allow-root <dir>` to allow scanning specific folders). See [docs/12-code-map.md](docs/12-code-map.md) and [src/m4/README.md](src/m4/README.md).

## Test commands

```sh
npm test
```

`npm test` runs `npm run build && npm run build:web && node --test dist/tests/*.test.js`. See [docs/13-evaluation.md](docs/13-evaluation.md) for measured counts, test families, what each test does not prove, and what was not tested.

## Repository layout

- `src/core/` — Map session provenance types and pure-TS SHA-256 helper (`mapSession.ts`)
- `src/m1/` — Workbook importer (`importWorkbook.ts`, `xlsxReader.ts`) and shared strict validator (`snapshotValidate.ts`, `validate.ts`)
- `src/m2/` — Deterministic impact engine (`engine.ts`), verify-first (`verifyFirst.ts`), hypothetical what-if (`whatif.ts`), batch parser/exporter (`batch.ts`), CLI (`cli.ts`)
- `src/m3/` — Single-file browser workbench (`main.ts`, `controller.ts`, `graphModel.ts`, `graphView.ts`, `mapLoader.ts`, `contrast.ts`, `briefAdapter.ts`, `evidenceText.ts`)
- `src/m3b/` — Plain-text coding-agent brief (`brief.ts`) and owner contract checklist (`ownerPlan.ts`)
- `src/m4/` — Read-only stdio MCP server (`server.ts`, `handlers.ts`, `whatifTool.ts`, `cli.ts`)
- `tests/` — Automated test suites (`T1`–`T19`), hand-check expectations (`tests/expected/`), and 36-change regression snapshot (`tests/snapshots/`)
- `fixtures/` — CH009 example result JSON and brief text
- `docs/` — Product, architecture, data contract, rules, testing matrix, evaluation evidence, and open organizer questions

## Honest limits and open questions

- **Open organizer questions**: Four rule and output-format questions remain unanswered (`docs/10-open-questions.md` — `Answers received: (none yet)`): R2 `Schema incompatible` first-hop mapping (`19..23` empty results; `22` under default `Data`), R5 `Degraded` vs `Uncertain` ranking (`4` changes and `14` labels depend on it), R5 root inclusion in `affected`, and expected output pair format.
- **Host & browser verification**: On Dev's machine (Antigravity App `2.32.1`), `analyse_change` and `get_service_path` worked from the global config over stdio, while the MCP App side panel did not render. The browser view was opened over local HTTP on Dev's machine and passed. Unverified: MCP App side-panel rendering in App `2.34.0` or later, real OS clipboard paste across environments, and opening `dist/web/index.html` directly from `file://` on another machine.
- **Batch export format**: Both CSV and JSON batch exports are **our assumption** (`docs/10-open-questions.md` question 4). In CSV exports only, cells starting with `=`, `+`, `-`, `@`, tab, or CR are prefixed with `'` to prevent spreadsheet formula injection (which changes literal cell text in CSV).
- **Deadline & access**: Event deadline (Dev's notes: 9 AM Sunday 29 Nov) and whether organizers can open a private GitHub repository (`cynox-66/Team-SPD`) are unconfirmed. No `LICENSE` file is currently in the repository.

## Third-party libraries

Locked versions are read from `package-lock.json` and licences from each installed `node_modules/<pkg>/package.json`. Node.js built-in modules (`node:crypto`, `node:fs`, `node:path`, `node:url`, `node:child_process`, `node:perf_hooks`, `node:test`, `node:assert`) are also used.

| Package | Kind | Locked version | Licence (`package.json`) | Notes |
| --- | --- | --- | --- | --- |
| `@modelcontextprotocol/sdk` | runtime | `1.32.2` | `MIT` | MCP server and stdio/in-memory transports |
| `cytoscape` | runtime | `3.35.0` | `MIT` | Interactive dependency graph rendering |
| `jszip` | runtime | `3.10.2` | `(MIT OR GPL-3.0-or-later)` | Used under `MIT` (reading `.xlsx` zip archives in M1) |
| `zod` | runtime | `4.6.7` | `MIT` | MCP tool input schema definitions |
| `@types/cytoscape` | dev | `3.21.9` | `MIT` | TypeScript declarations for Cytoscape |
| `@types/node` | dev | `20.19.43` | `MIT` | TypeScript declarations for Node.js built-ins |
| `exceljs` | dev | `4.4.0` | `MIT` | Test fixture workbook generation in M1 tests |
| `tsx` | dev | `4.23.15` | `MIT` | TypeScript execution helper (dev) |
| `typescript` | runtime | `5.9.3` | `Apache-2.0` | TypeScript compiler (`tsc`) and static JS/TS AST extractor (exact pin) |
| `vite` | dev | `8.4.0` | `MIT` | Browser bundler (`engines.node: ^20.19.0 \|\| >=22.12.0`) |
| `vite-plugin-singlefile` | dev | `2.3.4` | `MIT` | Inlines JS/CSS into single `dist/web/index.html` |

`npm audit` summary (do not run `npm audit fix --force` and do not downgrade):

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
- **DEV TO CONFIRM BEFORE SUBMISSION: list every AI tool each teammate used and for what**
