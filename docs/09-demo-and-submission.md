# Demo and submission

## What the organizers require (challenge book)
A runnable repo with commit history from the event window, a prototype (local or hosted), a README with setup, evaluation evidence, and disclosure of third-party libraries. Demo is 8 minutes: 1 problem, 1 architecture, 3 live, 1 unseen change, 2 questions.

## Demo steps
1. **1 min, problem and value.** Dev's KubeArmor story in one sentence, then say plainly this dataset is services, not files.
2. **1 min, architecture.** The flow picture: engine, rules, brief, three surfaces.
3. **3 min, live.** Open CH009 in the panel. Click S057 and read its path and the L097 evidence. Flip the label order and watch five services change. Open verify first (if built), confirm L097 as a what-if, see three services move. Copy the brief and have the agent call the tool.
4. **1 min, unseen change.** The jury names a change. Type it in. Show the paths and that a cycle ends.
5. **2 min, questions.** Prepared answers: why services and not files; why no token claim; what the data cannot show; which rules are assumptions.

## Fallback
The browser tab with the same view stays open next to the panel from the start. If the panel fails, switch tabs. If the screen fails, run the tool from the command line and read the text brief.

## Submission checklist (Aadi owns)
- [ ] README: what it is, how to run it, how to test it
- [ ] Evaluation evidence (Sakshi's section): what was tested, what was not
- [ ] Third-party libraries and licences listed; AI tool use disclosed
- [ ] Commit history is honest and from the event window
- [ ] Assumptions and open questions listed (docs/10)
- [ ] Demo rehearsed once end to end
- [ ] Submitted one hour before the deadline

## What the dataset cannot support (say so if asked)
Files, code, tests, git diffs; real-repo discovery; outage prediction (R6); any token saving figure.
