# Codebase Map (`faultline.codegraph/1`)

**Static import analysis. This is not a service risk label or an outage prediction.**

## What it is and what it is not

Faultline's **Codebase Map** scans a local JavaScript/TypeScript project folder using the TypeScript 5.x compiler AST and module resolver (read-only; it never executes code from the scanned repository) to build a static file-to-file import graph (`codegraph.json`).

- **Vocabulary**: `imports`, `imported by`, `change reach`, `review list`, `cycle`, `hub`, `type-only`, `runtime`, `dynamic`, `unresolved`.
- **No service labels**: Code edges have no strength (`Hard`/`Soft`), no evidence (`Confirmed`/`Inferred`), and no service labels. The Codebase Map never labels files as outage-prone or safe.
- **Edge direction**: Every edge in `codegraph.json` points `importer -> imported` (`from -> to`).
- **Change reach**: For a change in file `F`, **change reach** (`imported_by`) means files that import `F` directly or indirectly, found by walking edges backwards. `imports` walks edges forwards from `F`.

## Schema and `graph_id` checksum caveats

Codegraphs use schema `faultline.codegraph/1` (`src/code/types.ts`, validated by `src/code/validate.ts`):

- `files[]` — scanned JS/TS source files (`.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.mjs`, `.cjs`; `.d.ts` files are skipped and counted) with relative POSIX `id`, `ext`, `bytes`, `lines`, `parse_errors`, and 16-hex-char SHA-256 `digest`.
- `edges[]` — resolved local file edges (`from`, `to`, `kind`, `type_only`, `line`), sorted and deduplicated.
- `external[]` — external packages and Node core modules (`package`, `importers`, `declared`).
- `unresolved[]` — imports that were not resolved to a local scanned file, classified into mutually exclusive classes (`relative`, `bare-declared`, `bare-undeclared`, `workspace-package`, `computed-dynamic`, `absolute`, `outside-root`).
- `config`, `skipped`, `stats`, `warnings`, `limits` — full scan coverage transparency.

**Important caveats about `graph_id`**:
- `graph_id` (`cg-<12 hex>`) is a deterministic SHA-256 checksum over canonical JSON of the graph payload (excluding `scanned_at`, `warnings`, and `extractor.node`).
- It is a **checksum for accidental change**, **not** a universal content ID and **not** tamper-proof.
- The validator verifies internal consistency and the `graph_id` checksum against the JSON fields, but it **cannot** verify that file `digest` values match real files on disk.

## Limits and cooperative deadline honesty

Default hard caps (`src/code/limits.ts`):
- `max_file_bytes`: `1 MiB` (larger files are skipped and counted in `skipped.over_file_cap`, never truncated)
- `max_files`: `5,000`
- `max_dir_entries`: `50,000`
- `max_total_bytes_read`: `100 MiB`
- `max_edges`: `50,000`
- `max_resolver_calls`: `100,000`
- `max_unresolved`: `20,000`
- `max_external`: `5,000`
- `max_serialized_bytes`: `25 MiB` (enforced before `JSON.parse` in the browser and CLI)
- `scan_deadline_ms`: `60,000 ms` (60s)

**Cooperative deadline caveat**: JavaScript runs single-threaded. The scanner yields to the event loop (`setImmediate`) and checks the deadline and `AbortSignal` every 50 directories/files and every 200 directory entries. A single slow filesystem read or TypeScript module-resolution call can finish after the nominal deadline before the next check runs. Whenever any limit or deadline is hit, `stats.truncated` is set to `true` and a prominent **TRUNCATED** notice is shown in CLI, MCP, and web views.

## What is NOT followed (known blind spots)

Not followed:
- Computed dynamic imports (for example, `import(\`./plugins/${name}.js\`)`), recorded as `computed-dynamic`
- Bundler or test-runner config aliases/virtual modules (Vite, Webpack, Jest, Vitest custom resolvers)
- `import.meta.glob`, plugin registries, dependency-injection containers, string-based routing
- Cross-package workspace resolution through `package.json` `exports` (recorded as `workspace-package`)
- TypeScript project `references` (listed in `config.project_references_not_followed`, root config only in v1)
- Symlinks (skipped and counted in `skipped.symlinks`, never followed)
- Declaration files (`.d.ts`, `.d.mts`, `.d.cts`) and `.json` imports (counted, not graph edges)
- Languages outside JS/TS (`.vue`, `.svelte`, `.py`, `.css`, etc. are counted in `skipped.unsupported`)

## CLI usage and `--fixed-meta` policy

```sh
# Scan a directory (prints coverage summary to stdout; writes no file by default)
npm run scan -- <dir>

# Write a validated codegraph.json (refuses to overwrite without --force; refuses protected source/config paths)
npm run scan -- <dir> --out codegraph.json

# Query change reach (imported_by) or forward imports
npm run code:reach -- codegraph.json src/core/config.ts --depth 2
npm run code:reach -- codegraph.json src/index.ts --direction imports --no-type-only

# Print coverage summary, cycles, and top fan-in/fan-out hubs
npm run code:overview -- codegraph.json --top 10
```

**`--fixed-meta` policy**: `--fixed-meta` sets `scanned_at` to `1970-01-01T00:00:00.000Z` and `extractor.node` to `"fixed"`. It is strictly for reproducible test/sample fixtures (such as `fixtures/code/sample.codegraph.json`); the timestamp is artificial and the scan is not a record of when it ran.

## MCP codebase tools and `FAULTLINE_ALLOWED_ROOTS`

The read-only MCP server (`src/m4/`) exposes three codebase tools alongside the three service tools:
- `scan_codebase` — scans a folder inside an explicitly allowed root and stores up to 3 graphs in an in-memory LRU cache.
- `code_reach` — returns change reach (`imported_by`) or `imports` for one file, flagging `STALE:` if files changed on disk since the scan.
- `code_overview` — returns scan coverage, cycles, hubs, and unresolved counts by class.

By default, no folders are allowed until you configure `FAULTLINE_ALLOWED_ROOTS` (path-delimiter-separated list of directories) or pass `--allow-root <dir>` when starting `dist/src/m4/cli.js`. See [src/m4/README.md](../src/m4/README.md) for configuration examples.

## Optional manual golden test (`FAULTLINE_GOLDEN_KY`)

`tests/code-golden-ky.test.ts` is skipped by default and never accesses the network. To run it manually against a local checkout of `sindresorhus/ky` (pinned commit checked during development):

```sh
FAULTLINE_GOLDEN_KY=/path/to/local/ky node --test dist/tests/code-golden-ky.test.js
```

It scans `source` and `test` and verifies `77` scanned files and `182` distinct `(from, to)` file pairs.
