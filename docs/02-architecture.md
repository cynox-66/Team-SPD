# Architecture

```
workbook (xlsx)
   |  scripts: validate + convert        [M1]
   v
snapshot.json  (read-only, has a snapshot id)
   |
   v
ENGINE  pure function: (snapshot, change, rules) -> result      [M2]
   |                         |
   |                         +-> verify-first: re-runs the engine with one edge changed
   v
result JSON  (docs/03-data-contract.md)
   |-> BRIEF text generator                                      [M3b]
   |-> WEB VIEW (one self-contained HTML file)                   [M3]
   |-> MCP SERVER with two read-only tools                       [M4]
         tool 1: analyse change -> brief text + structured result
         tool 2: path for one service
         same view offered as an MCP App (side panel) where the host supports it
```

## Module boundaries
- **Engine** knows nothing about screens or protocols. It takes plain data and returns plain data.
- **View** only reads a result JSON. It never recomputes labels itself; when a rule is flipped it calls the engine.
- **Brief generator** only reads a result JSON.
- **MCP server** is a thin wrapper that calls engine + brief and returns them.

Because every part talks through the result JSON, three people can work in parallel from the fixture in `fixtures/` before the real engine exists.

## Proposed stack (Dev confirms when BUILD starts)
TypeScript everywhere: one language for engine, view and MCP server, so the view can run the engine in the browser. Views are bundled into one HTML file. Graph drawing with a permissive library (Cytoscape.js or React Flow, both MIT). MCP via the official TypeScript SDK and the MCP Apps extension. All third-party libraries are listed in the README at submission (required).

## Surfaces and the honest caveat
| Surface | Shows the view? | Status |
| --- | --- | --- |
| Standalone web page | yes | jury path, always works |
| Antigravity App side panel (MCP Apps) | yes, if supported | v2.34.0 or newer; changelog says gradual rollout; plan and admin limits unverified |
| VS Code Copilot inline | yes | per MCP Apps docs, untested by us |
| Antigravity IDE and CLI | no, text only | brief text is the same |

Sources: https://antigravity.google/docs/mcp-apps/ , https://antigravity.google/changelog.md , https://modelcontextprotocol.io/extensions/apps/overview

## Reuse versus build
Reuse libraries for graph drawing, MCP and bundling. Build ourselves: engine, rules panel, evidence view, brief, verify-first, tests. Product ideas from CodeScene, Sourcegraph, Serena and CodeRadius are inspiration only; we copy no code. Any copied code needs its licence and notice kept.
