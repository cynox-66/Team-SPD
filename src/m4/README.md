# M4: Read-only MCP Server (`Before It Breaks` / Faultline)

Thin, read-only Model Context Protocol (MCP) wrapper over the M2 impact engine (`src/m2`) and M3b brief generator (`src/m3b`).

## Build and run

```sh
npm ci
npm run build
npm run build:web
npm run mcp
```

- `npm run build` compiles TypeScript into `dist/`.
- `npm run build:web` builds the single-file M3 web view at `dist/web/index.html`.
- `npm run mcp` starts the stdio MCP server (`node dist/src/m4/cli.js`).

## Flags and environment variables

- `--snapshot <path>`: override the path to `snapshot.json`.
- `PS04_SNAPSHOT_PATH`: fallback env var for `snapshot.json` if `--snapshot` is not passed (defaults to `<repoRoot>/snapshot.json`).
- `PS04_VIEW_HTML`: optional absolute path to a custom single-file view HTML (defaults to `<repoRoot>/dist/web/index.html`).

All diagnostics go to `stderr`; `stdout` is reserved strictly for MCP JSON-RPC protocol messages.

## Exposed tools (both read-only)

1. `analyse_change`
   - Inputs (all optional; `{}` defaults to `CH009`):
     - `change_id` (e.g. `"CH009"`) OR `component_id` + `change_type` (e.g. `"S017"`, `"Unavailable"`)
     - `urgency` (optional string)
     - `schema_incompatible_first_hop_types` (`("API" | "Data" | "Event" | "Auth")[]`)
     - `label_order` (`"High>Degraded>Uncertain" | "High>Uncertain>Degraded"`)
     - `root_listed_in_affected` (`boolean`)
     - `include_verify_first` (`boolean`, default `true`)
   - Output: plain-text brief in `content[0].text` and `EngineResult` in `structuredContent`.
   - Example call: `{ "change_id": "CH009" }` or `{ "component_id": "S017", "change_type": "Unavailable" }`.

2. `get_service_path`
   - Inputs:
     - `service_id` (required, e.g. `"S057"`)
     - Same optional change selector (`change_id` or `component_id` + `change_type`) and rule overrides (`schema_incompatible_first_hop_types`, `label_order`, `root_listed_in_affected`)
   - Output: plain-text path & edge evidence in `content[0].text` and structured path details in `structuredContent`.
   - Example call: `{ "service_id": "S057", "change_id": "CH009" }`.

## Panel resource (`ui://before-it-breaks/panel.html`)

- Serves `<repoRoot>/dist/web/index.html` (or `PS04_VIEW_HTML`) with MIME type `text/html;profile=mcp-app`.
- **Known limit**: `dist/web/index.html` is currently the standalone view and has no MCP Apps `postMessage` bridge yet, so it does not automatically update from an agent's tool call inside a panel. Hosts without `io.modelcontextprotocol/ui` support receive the exact same plain-text brief via `content[0].text`.

## Example MCP host config (stdio)

This is an illustrative example using absolute paths; it has **not** been tested inside the Antigravity App side panel (Dev owns the host test):

```json
{
  "mcpServers": {
    "before-it-breaks": {
      "command": "/opt/homebrew/bin/node",
      "args": ["/ABS/PATH/TO/Team-SPD/dist/src/m4/cli.js"],
      "env": {
        "PS04_SNAPSHOT_PATH": "/ABS/PATH/TO/Team-SPD/snapshot.json",
        "PS04_VIEW_HTML": "/ABS/PATH/TO/Team-SPD/dist/web/index.html"
      }
    }
  }
}
```
