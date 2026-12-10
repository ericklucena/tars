# TARS: development plan

Tick steps here (`- [x]`) as they are finished; `/finish-step` does it. `/next-step` starts the
first unchecked one.

This file holds what is ahead: ground rules, roadmap, the open slices, **Later**, **Housekeeping**
and **Open questions**. Finished slices and closed housekeeping items move word for word to
[plan-history.md](plan-history.md), under the same step ids. Requirement ids (C1, R2, …) are in
[guidelines/product.md](guidelines/product.md).

## Ground rules

Every step is one reviewable change that builds, passes its checks and leaves the project runnable.

- About 400 changed lines of main code or fewer. Main code is TypeScript in `src/` and extension
  content (skills, commands, subagents, profiles, templates). Bigger steps are split before
  starting.
- Done means: `npm run check` and `npm run build` pass with no diff in built bundles, tests cover
  the new behaviour, and the guidelines match the code.
- Sizes: **S** about half a day, **M** about a day, **L** more and worth splitting.
- Steps marked **(spec)** start with a short spec agreed with the user.

## Roadmap

    Slice 0  Foundation      ──▶ an empty TARS extension installs in Junie from this repo; checks run in CI
    Slice 1  Core            ──▶ /tars reports config, stacks and guideline layers correctly on sample repos
    Slice 2  Review          ──▶ /tars-review writes validated JSON at three levels, rendered to chat, Markdown and HTML, measured against N1
    Slice 3  GitLab and MR   ──▶ reviews and MR descriptions posted to real MRs on the self-hosted GitLab, no duplicates

## Slice 2: Review

When this slice is done, `/tars-review` reviews a working tree, branch or commit range at
`quick`, `standard` or `deep`. The model writes review JSON, a script validates it, and scripts
render it to chat, Markdown and HTML under `.tars/reviews/`. An evaluation run is recorded
against the N1 targets at each level. The evaluation suite comes before `standard` and `deep`,
so both are measured as they are built.

- [x] **2.1 Review schema (M, spec).** `schemas/review.v1.json`, its TypeScript types and the
  first test vectors, starting from the draft in `archive/brainstorm.md`. The spec covers the
  target as the `target` script prints it, the source list from `guidelines`, the TARS version,
  each finding's location with `side`, evidence, confidence and rule reference (R4), the count
  dropped by verification (R5), a `coverage` block listing what was not reviewed and why (R7),
  and ticket alignment with a `skipped` status (R9). It decides how a finding cites a
  project-layer source and writes the fixed definitions of the four severities (R3). Updates the
  schemas table in `architecture.md`.
- [x] **2.2 Review validation and save (M, spec).** A `review` script that reads the model's
  draft JSON from a file inside `.tars/`, validates it with Ajv plus the checks a schema cannot
  express (rule references name a listed source, location files are in the target, levels are
  respected), builds the review from the draft (ids, counts, target and sources come from the
  script), prints errors short enough for the model's one repair attempt (R2), and saves a valid
  review with `writeOutput`. Whether lines fall inside the diff, and whether the evidence is in
  the file, move to 2.3. The spec covers options, error format and exit codes.
- [ ] **2.3 Review scope (M, spec).** What is reviewed, decided before the model sees the diff:
  `review.ignore` applied, binary and generated files left out, a large diff split into chunks by
  file or folder within a line budget (R7). Everything left out is listed with its reason and
  goes into `coverage`. The parsed diff it builds also feeds two checks of the `review` script:
  every finding's lines fall inside one hunk on their side, and each line of its `evidence`
  appears in the file on that side. The spec decides between an option on `target` and a script
  of its own.
- [ ] **2.4 Chat and Markdown renderers (M).** `src/core/review/render/`, wired into the `review`
  script. The chat block fits one screen (N9) and carries no humor. Snapshot tests on the
  vectors from 2.1.
- [ ] **2.5 `/tars-review` and the `quick` level (M, spec).** The `/tars-review` command and the
  `tars-code-review` skill: project context, scope, one pass reporting blockers and majors only,
  the JSON draft, the `review` script, one repair, the reply. The command reads level and target
  from free text (`deep`, `branch`, `main..HEAD`), following the command rules in
  `extension-format.md`. Run in Junie and in Claude Code; the Claude Code run closes the
  Housekeeping item on running the shared skills there.
- [ ] **2.6 Evaluation fixtures and scorer (M, spec).** Seeded defects on branches of the Java
  and React fixture repositories in `evals/repos/`, with expected findings (file, line range,
  severity, rule) for each, and a scorer in `src/dev/` that compares review JSON with them:
  recall, false positives, stability across runs. The spec defines what counts as a match.
- [ ] **2.7 Evaluation runner and first baseline (S, spec).** A runner that has Junie run the
  review skill non-interactively N times per fixture (Junie only; Claude Code is checked by hand
  at each level step), stores the results and scores them. First baseline at `quick`.
- [ ] **2.8 `standard` level and verification pass (M).** The full checklist at every severity,
  and a verification pass that drops findings the code does not back up and records how many
  (R5); in the same agent or a `tars-review-verifier` subagent, decided in its plan. Evaluation
  run against the 70% target.
- [ ] **2.9 `deep` level (M, spec).** Five `tars-review-<area>` subagents, one per baseline area,
  findings merged and de-duplicated, then verification. Ticket alignment recorded as skipped
  (R9 waits for T3). Evaluation run against the 80% and 4-of-5 targets.
- [ ] **2.10 HTML renderer (S).** The `html` renderer, written to `.tars/reviews/`; the reply
  names the file and how to open it, the script opens nothing. Snapshot test.

## Later

Wanted but not planned into steps yet. Each says what it is and what it waits for.

- **Guidelines in subfolders.** `AGENTS.md` and `CLAUDE.md` below the project root (both vendors
  read them for files in that folder). Not read since 1.3: a review would have to apply each one
  only to changed files under its folder. Waits for the review scope of 2.3 and the first
  evaluation runs.
- **Slice 3 in detail.** Planned into steps when slice 2 is close to done.
- **Dogfood and pilot.** Two weeks of the author's own use, tuning rubric, profiles and voice, then
  one or two teammates through the private marketplace. Waits for slice 3.
- **Jira ticket reading (T3) and ticket alignment (R9).** Waits for slice 3.
- **`/tars-explain`, `/tars-onboard`, `/tars-test-gaps` (E1, O1, TG1).** Waits for the pilot.
- **`/tars-diagram`, `/tars-design-doc`, `/tars-adr`, `/tars-impact` (D1, A1).** Waits for the commands above.
- **GitHub adapter.** Waits for a need.
- **Kotlin profile.** A Kotlin-only Gradle project matches the `java` profile through
  `build.gradle.kts` and gets Java rules (accepted in 1.6). A `kotlin` profile and a narrower
  `java` marker. Waits for a Kotlin project on the team.

## Housekeeping

Work on the codebase itself that no step owns. Each item says what was seen, what is known, what
is not, and the options, so it can be picked up cold.

- **Later steps to adjust after 0.4.** Commands from 2.x take free text only (see the rules in
  extension-format.md), and an evaluation run cannot call a command by name in Junie. Junie CLI
  does not run a command typed with nothing after it (found in 0.5), so help and usage text for
  1.10 and 2.x show the Junie CLI form with text (`/tars status`).

- **Run the shared skills in Claude Code (from 1.9).** Junie runs are done (extension-format.md
  E12–E15). Not yet run in Claude Code: the `claude` CLI was not on the shell `PATH`. Expected on
  `evals/repos/mixed`: 7 project, 16 stack and 6 baseline sources in the `guidelines` script's
  order, and the `guidelines.extra: not found: docs/missing.md` warning under `Warnings:`; with
  `voice.humor: 150`, the `TARS can't use its config:` reply; with `voice.humor: 90`, a reply
  starting `Humor at 90%. Running at 75.` Add the `/tars` checks of 1.10: `/tars:tars level deep`
  writes `.tars/config.yml` without asking, `/tars:tars humor 60` asks before it writes the personal
  file. Natural moment: the Claude Code run of 2.5.

## Open questions

Decisions waiting on the user or on someone else.

None.
