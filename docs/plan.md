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
- [x] **2.3 Review scope (M, spec).** What is reviewed, decided before the model sees the diff:
  `review.ignore` applied, binary files and files over 2000 changed lines left out, the rest
  split into chunks of at most 800 changed lines in path order (R7). A `scope` script gives the
  skill the target, the chunks and what was left out; the `review` script computes the same scope
  and writes it into `coverage`. Globs are matched by TARS's own matcher. The diff checks moved
  to 2.4.
- [x] **2.4 Diff checks and related locations (M, spec).** The `review` script parses the diff
  and refuses a finding whose lines are not inside one hunk on their side, or whose `evidence`
  does not appear in the file on that side. A finding may carry
  `related: [{ file, startLine, endLine, evidence }]` pointing at any file of the project, not
  only changed ones (a caller that still uses a deleted endpoint); the main `location` stays on
  the diff so GitLab can anchor it, and the script checks that each related file exists and
  contains its evidence. Both schemas go to 1.1; the draft schema's `notReviewed` description
  then says that only `not-reached` entries belong there (the scope lists the rest, since 2.3).
- [x] **2.5 Chat and Markdown renderers (M).** `src/core/review/render/`, wired into the `review`
  script. The chat block fits one screen (N9) and carries no humor. Snapshot tests on the
  vectors from 2.1.
- [x] **2.6 `/tars-review` and the `quick` level (M, spec).** The `/tars-review` command and the
  `tars-code-review` skill: project context, scope, one pass reporting blockers and majors only,
  the JSON draft, the `review` script, one repair, the reply. The command reads level and target
  from free text (`deep`, `branch`, `main..HEAD`), following the command rules in
  `extension-format.md`. Run in Junie and in Claude Code; the Claude Code run closes the
  Housekeeping item on running the shared skills there.
- [x] **2.7 Evaluation fixtures and scorer (M, spec).** Seeded defects on branches of the Java
  and React fixture repositories in `evals/repos/`, with expected findings (file, line range,
  severity, rule) for each, and a scorer in `src/dev/` that compares review JSON with them:
  recall, false positives, stability across runs. The spec defines what counts as a match.
- [x] **2.8 Evaluation runner and first baseline (S, spec).** A runner that has Junie run the
  review skill non-interactively N times per fixture (Junie only; Claude Code is checked by hand
  at each level step), stores the results and scores them. First baseline at `quick`.
- [x] **2.9 Project context in the review (S).** The 2.8 baseline showed that no run used
  `tars-project-context`, so no rules were loaded (rule agreement 1%). The review skill starts
  by reading `../tars-project-context/SKILL.md`, doing what it says and reading every guideline
  file it lists, before the scope. Case fixes from that baseline: the React cases render the new
  component, and `checkout` gets an acceptable entry (order button pressed twice). The baseline
  is re-scored on the fixed cases, and `quick` is run again to measure the fix alone. The bar
  was 27 of 30 runs using the context; the rerun had 26 (the other 4 refused, saying the
  context skill was unavailable), and the step closes there: rule agreement went from 1% to 76%.
- [x] **2.10 Guidelines from the scope (S, spec).** The `scope` script returns the guidelines
  that apply and the config in effect, so the review no longer depends on the model opening the
  context skill (2.9: 4 of 30 runs refused because they took it for an unavailable skill).
  Paths, not text: Claude Code gives the model only about 30,000 characters of a command's output
  inline. Two new keys, `guidelines` (the `guidelines` script's sources, one array, in order) and
  `config` (for `voice.humor` and `review.defaultLevel`); the review skill reads the listed files
  after the scope and drops its § 0. Evaluation runs move to `gpt-6-luna` at effort `low` until
  the procedure is stable. `quick` rerun: 30 of 30 saved, a guideline file read before the first
  diff.
- [x] **2.11 `standard` level and verification pass (M).** The full checklist at every severity,
  and a verification pass that drops findings the code does not back up and records how many
  (R5); in the same agent or a `tars-review-verifier` subagent, decided in its plan. Evaluation
  run against the 70% target. Built in the same agent; the run passed (recall 92% read
  correctly, stable blockers 5/5), but verification dropped nothing in 30 of 30 runs (see
  Housekeeping).
- [x] **2.12 `deep` level (M, spec).** Five `tars-review-<area>` subagents, one per baseline area,
  findings merged and de-duplicated, then verification. Ticket alignment recorded as skipped
  (R9 waits for T3). Evaluation run against the 80% and 4-of-5 targets. Run: recall 95%, stable
  blockers 5/5, 27 of 30 saved; Junie delegated in only 9 of 30 (see Housekeeping), Claude Code
  in every check.
- [x] **2.13 Before and after for suggestions (S, spec).** A finding with `suggestion.code`
  gets the exact text of its located lines (new side) as the "before", filled in by the
  `review` script from the file it already reads for the evidence check, never typed by the
  model (`evidence` can be partial, cut with `…`, or quote code outside the lines, so it is not
  a "before"). Proposed key `suggestion.original`, optional, refused in the draft, at most 4000
  characters: review schema to 1.2. The Markdown renderer shows the two as a pair; expected
  outputs regenerated. The spec settles the key name, the size limit and what happens when the
  lines are longer than it. Built as `suggestion.original` (left out over 4000 characters), with
  `Before:`/`After:` labels; every Markdown code block also got the file's extension as its
  language tag, at the user's request.
- [ ] **2.14 HTML renderer (S).** The `html` renderer, written to `.tars/reviews/`; the reply
  names the file and how to open it, the script opens nothing. Snapshot test.

## Later

Wanted but not planned into steps yet. Each says what it is and what it waits for.

- **Filter path-scoped rules in the scope script.** A `.claude/rules` source with `paths` is
  applied by the model to the changed files that match. Doing it in `scope` (leaving out sources
  that match no changed file) needs TARS's glob matcher to agree with Claude Code's `paths`
  semantics. Waits for a check of that against the vendor's documentation.
- **Guidelines in subfolders.** `AGENTS.md` and `CLAUDE.md` below the project root (both vendors
  read them for files in that folder). Not read since 1.3: a review would have to apply each one
  only to changed files under its folder. Waits for the first evaluation runs; the per-file
  scoping it needs can build on the review scope of 2.3.
- **Generated files by header.** Leaving out files that say `@generated` or `DO NOT EDIT` in their
  first lines, besides the `review.ignore` globs. Needs a read of each changed file; waits for a
  generated file that the globs miss in practice.
- **Chunk limits as config keys.** `CHUNK_LINES` (800) and `MAX_FILE_LINES` (2000) are constants.
  Waits for the evaluation runs to show a need.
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
  file. Also from 2.6 (Junie runs are E18–E20): `/tars:tars-review quick branch` on a branch
  that seeds a blocker, a major and a nit should save a review with no nit, print the chat block
  unchanged and delete the draft. The `deep` and clean-`main` checks were run at `standard` in
  2.11 (E24). The `claude` CLI is installed (2.1.346), and `claude -p` dispatches a plugin's
  slash command with `--plugin-dir`; run on `claude-haiku-5-5` at effort `low`. Planned as its
  own small change after 2.11.

- **Verification drops nothing (from 2.11).** In the `standard` run (`evals/results/2026-12-11-standard/`)
  `dropped` was 0 in all 30 Junie runs and in both Claude Code runs, though 28 Junie logs show a
  verification section. Not known: whether nothing deserved dropping (false positives were 0.3
  per run, all whole-file "no tests" majors that are arguably fair) or the agent approves its own
  findings. Options for 2.12: move verification into a `tars-review-verifier` subagent shared
  with `deep`; seed a case with plausible-but-wrong bait to measure whether verification catches
  it; or leave it until `deep` shows the same. **2.12:** `deep` verification (by the parent, which
  did not raise the findings) dropped 0 in all 27 saved Junie runs, the 9 delegated ones included,
  and 4 in the one Claude Code run (Haiku). So the model and tool matter more than who verifies.
  Next option: the bait case, which tells "nothing to drop" from "approves everything".

- **`standard` rarely reports minors and nits (from 2.11).** Of 105 findings in the run, 3 are
  minors and none a nit; `discount` E5 and `checkout` E6 were never found, and two minor seeds
  were matched only by majors one step off. Recall passes because it counts blockers and majors
  only. Not known: whether the cause is the model (`gpt-6-luna` at `low`) or the skill text.
  Options: a minor and nit score in the scorer; stronger wording in § 3 of the review skill; a
  run at a higher effort to separate the two.

- **Scorer assigns a finding to the wrong seed (from 2.11, rule from 2.7).** In
  `java-spring/refund`, E3 (query in a loop, lines 63–65, major) is scored as found in runs 2 and
  5, but both matches are the debug-output minor at line 68 (E6): line 68 is inside E3's range
  widened by 3, minor is one step from major, and entries take findings in case order, so E3 wins.
  Corrected, E3 is 0 of 5 and recall 92% (78/85), not 94%. Options: assign by the best overall
  match (largest unwidened overlap across all entries first), or prefer an entry whose unwidened
  range contains the finding. Changes the agreed matching rule in testing.md, so it is a spec
  change; rescore the committed baselines after.

- **Junie offers subagents only in some sessions (from 2.12).** In headless Junie 26.12.1 the
  `deep` specialists ran in 9 of 30 evaluation runs (Subagents setting Auto) and 1 of 3 (Inherit);
  the other runs said the specialists were unavailable and the main agent reviewed every area
  itself, which the reply now names (`Reviewed in this agent, not by a specialist: …`). Known: the
  setting chooses the subagents' model, `junie --help` has no switch, the review stays complete.
  Not known: what makes a session offer them, and whether the interactive CLI or the IDE plugin
  behaves the same. Options: ask JetBrains; try `--agent-location` or a project `.junie/agents/`
  copy in a spike; have the `review` script record which areas ran in a specialist (a draft key,
  schema 1.2), so the fallback is counted in every saved review.

## Open questions

Decisions waiting on the user or on someone else.

None.
