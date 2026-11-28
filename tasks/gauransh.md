# Gauransh Grover (GauranshGrover): Web view (the screens)

Proposed assignment for Dev's review. Dev may change it; the change is made in `docs/06-ownership.md`.

## You own
- M3 the web view: change picker, affected map and list, evidence card for one service, rules panel, brief with a copy button
- Showing "no consumers found under the current rules" for empty results
- Rendering all data as plain text (no data may be rendered as HTML)

## Before BUILD starts (do these now)
- Read docs/01, docs/02, docs/03 and docs/05.
- Open `fixtures/ch009.result.json` and sketch on paper what the screen shows for it.
- Check you can run a small web project locally (Node.js, a code editor).

## When STATUS.md says BUILD
- Build the view against `fixtures/ch009.result.json` first. It reads a result JSON and draws it. It never recomputes labels.
- Pick a graph library with a permissive licence (Cytoscape.js or React Flow, both MIT) and tell Dev the choice. Note it for the README disclosure.
- The output must bundle into one self-contained HTML file (a requirement for the MCP App version).
- When Dev has the real engine, switch from the fixture to the engine call for rule changes.

## Inputs and outputs
- You receive: Result JSON (docs/03).
- You deliver: A view that works from the fixture, in a browser, at phone and desktop widths.

## Done means
CH009 fixture renders: 20 services, 15 Degraded and 5 Uncertain with the right colours; clicking S057 shows its path and the limiting edge L097; works with the network off.

## Do not
- Do not change the result JSON shape. Ask Dev.
- Do not compute labels in the view.
- Do not edit another person's area. Ask them or Dev.
- Do not present an assumption as a fact. See `docs/10-open-questions.md`.

## Who you depend on, and who depends on you
See the table in `docs/06-ownership.md`. When you are blocked for more than 20 minutes, tell Dev.

## Working with an AI tool
Your tool reads `AGENTS.md` and `agents/gauransh.md`. Both are made from the same facts as this file.
