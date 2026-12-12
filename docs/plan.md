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
