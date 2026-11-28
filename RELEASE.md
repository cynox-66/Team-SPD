# Release checklist (for human owner before submission)

Do not automate tagging, visibility changes, or licence creation without team agreement. Walk through these steps on the target submission machine:

1. **Clean clone & verification gate**:
   ```sh
   git clone <REPO_URL> faultline-clean-check
   cd faultline-clean-check
   npm ci
   npm run verify
   ```
   Confirm `npm run verify` exits `0` (`typecheck`, `build`, `build:web`, all tests, `check-bundle.mjs` `< 10 MiB`, `licenses.mjs --check`).

2. **Check honest commit history from the event window**:
   ```sh
   git log --oneline
   git log --oneline | wc -l
   ```
   Do **not** rewrite history. As of branch `dev/faultline-access-release` (prior to the final docs commit), `git log --oneline | wc -l` reported `84` commits (`85` once the release docs commit lands, and PR merge adds 1). Record the final post-merge count if needed.

3. **Confirm repository access & visibility**:
   - Live check on `2026-11-28` showed `cynox-66/Team-SPD` is **`PRIVATE`**.
   - Decide whether organizers/judges already have collaborator access, or make the repository accessible via GitHub Settings before the deadline.

4. **Confirm licence decision**:
   - Currently there is **no `LICENSE` file** in the repository. Decide as a team whether to add one (all runtime dependencies are MIT or Apache-2.0, `jszip` dual-licensed under `MIT OR GPL-3.0-or-later` used under MIT).

5. **Confirm organizer answers, AI disclosure, & manual checks**:
   - Check `docs/10-open-questions.md` for any late organizer answers (`R2` / `R5` / output format).
   - AI tools are listed in `README.md` (Antigravity, ChatGPT, Instinct), confirmed by Dev on 29 Nov 2026.
   - Complete `docs/manual-checks.md` and one timed 8-minute rehearsal following `docs/09-demo-and-submission.md`.

6. **Decide release tag, submission route, & deadline**:
   - Deadline is 9:00 AM sharp Sunday 29 Nov 2026 IST via the organizers' Google Form (organizer schedule message forwarded by Dev on 27 Nov 2026). Dev Jaiswal (team captain) submits the form. Still to confirm: the Google Form link.
   - Once `main` holds all merged PRs cleanly, tag the submitted commit (for example `v0.1.0-innovedam` or team-chosen tag) and submit through the official route before the cutoff.
