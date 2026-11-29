# Security policy

## Reporting a vulnerability

Email <devj2311@gmail.com> with:

- what you found and where (hosted demo, local server, MCP plugin, or CLI)
- steps to reproduce
- the impact you see

Please do not open a public GitHub issue for a suspected vulnerability. Email is the private channel for now; if private GitHub vulnerability reporting is enabled on this repository later, this file will be updated.

Faultline is a student hackathon project maintained by a small team. Every report will be read and investigated, but we cannot promise response or fix times.

## Scope

In scope:

- the hosted demo at <https://faultline-team-spd.vercel.app/>
- the local companion server (`npm run serve`)
- the MCP server / plugin and the CLI

Out of scope: the supplied PS-04 challenge dataset itself, and the organizers' own infrastructure.

## Supported versions

Only the latest `main` branch and the current hosted deployment receive fixes. The published npm package (`team-spd-faultline`) follows the repository.

## Built-in protections (current behavior)

Faultline is read-only by design. As of 2026-11-29 the code enforces:

- **No code execution**: static import analysis only; it never runs `npm install`, build scripts, or repository code.
- **Local server confinement**: binds to `127.0.0.1` only, with a strict Content Security Policy and a per-process `x-faultline-token` header.
- **Allow-listed local scanning**: local folder scans are restricted to directories explicitly passed with `--allow-root` / `FAULTLINE_ALLOWED_ROOTS`.
- **Bounded hosted scans**: an isolated worker with hard limits (25 MiB archive, 5,000 files, 200 MiB unzip budget, 25-second deadline, bounded serialized output); zip entry counts and declared uncompressed sizes are checked before extraction.
- **Fail-closed rate limits**: hosted scans are limited per hashed IP and globally, including a fixed total scan budget; when the counter store is unreachable, new hosted scans are rejected rather than run unguarded.
- **Unguessable, expiring share links**: 128-bit random ids, 30-day expiry, and only the derived graph is stored, never source archives.
- **Path scrubbing**: user-facing notices strip absolute file paths.
- **Spreadsheet safety**: CSV exports prefix formula-leading characters (`=`, `+`, `-`, `@`, tab, CR) with `'`.

If you find a way around any of these, that is exactly what we want to hear about.
