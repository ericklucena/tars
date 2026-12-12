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
    Slice 3  Local commands  ──▶ MR description drafts, test gaps, diagrams, explanations and guides, all without GitLab
    Slice 4  GitLab          ──▶ reviews and MR descriptions posted to real MRs on the self-hosted GitLab, no duplicates
    Slice 5  Architecture    ──▶ design docs, ADRs and impact analysis grounded in the code

## Slice 3: Local commands

When this slice is done, `/tars-mr-describe`, `/tars-test-gaps`, `/tars-diagram`,
`/tars-explain` and `/tars-onboard` work on a local repository without `glab`. Each follows the
review's pattern: the model writes JSON, a script validates it, and scripts render it to chat and
Markdown under `.tars/`. GitLab moved to slice 4 so these are usable first; an MR description is
saved as a draft to paste by hand until then. Diagrams come before explanations and guides, which
embed them.

- [x] **3.1 Ticket key and link (S, spec).** T1 and T2 in core: the key from the start of the
  branch name, then from commit messages, with `tracker.keyPattern`; the link from
  `tracker.baseUrl`. Reported by the `scope` script and by `/tars status`. Cases: no key, a key
  only in commits, several keys, no `baseUrl`, a detached `HEAD`.
- [x] **3.2 MR description schema and renderers (M, spec).** `schemas/mr.v1.json`, its types,
  test vectors, and `md` and `chat` renderers with snapshots. The sections of M1, the title of
  M2 from `mr.titleFormat`, and test evidence of M4, including the "no evidence" case.
- [x] **3.3 `/tars-mr-describe` (M, spec).** Command, skill and script: target, commits, ticket
  key (3.1), the latest saved review for the same target if any (M3), the draft validated and
  saved to `.tars/mr/` (M5, draft half). Without `glab` nothing is missing: posting is slice 4.
- [x] **3.4 MR description cases and checker (M, spec).** Five cases on `evals/repos/` (branch,
  commits, config, an earlier review) and a checker for the fixed parts (sections present, no
  "N/A", title format, ticket, test evidence matches the diff, a review's use).
- [x] **3.5 MR description runs (S, spec).** The runner learns to run `tars-mr-description`
  (`--skill mr`) and a Claude Code mode; three runs per case in Junie and one in Claude Code,
  recorded under `evals/results/` and checked. Sets the baseline.
- [x] **3.6 Test-gaps schema and renderers (M, spec).** `schemas/test-gaps.v1.json` (TG1):
  changed or risky code without tests, ranked by risk, each with suggested test cases. Decides
  how it relates to the review's `tests` specialist (2.12), which looks at the same code.
- [x] **3.7a Test-gaps draft and script (M, spec).** `schemas/test-gaps-draft.v1.json`, the
  checks (a gap may be in any file; evidence and lines read in the new version), the build, the
  `test-gaps` script and `.tars/test-gaps/`. Split from 3.7 (about 450 lines of main code).
- [x] **3.7b `/tars-test-gaps` (M, spec).** Command and skill over a target, suggested tests in
  the stack's test style (the `tests` rule files of the stacks in effect, the project guidelines,
  one existing test as the model), the risk table quoted, saved to `.tars/test-gaps/`.
- [x] **3.7c The answer after the chat block (S, spec).** The runner keeps each run's final
  answer (`run-<k>.answer.txt`, paths scrubbed), the MR checker gets an `answer` check, and
  `eval-answers` backfills the committed MR baselines. Split from 3.7c (about 600 lines of main
  code with 3.7d).
- [x] **3.7d Test-gap cases and checker (M, spec).** Cases on `evals/repos/` with seeded gaps and
  tested code that must not be reported, a checker for the fixed parts (with the `answer` check),
  the runner learning `--skill test-gaps`; runs and a baseline.
- [x] **3.8 Diagram schema and renderer (S, spec).** Mermaid source only (D1): sequence,
  component, C4 and ER. A schema the model fills, a script that writes the Mermaid text and
  checks it is well formed, snapshots per diagram kind.
- [x] **3.9 `/tars-diagram` (M, spec).** Command and skill: a subject (path, flow or topic) to a
  diagram grounded in the code, saved to `.tars/diagrams/`.
- [x] **3.10a Document schema and renderers (M, spec).** One document family for explanations
  and guides: `schemas/document.v1.json` (kind `explanation`), its draft and saved file, the
  checks, and the Markdown and chat renderers with snapshots. Split from 3.10 (about 690 lines of
  main code).
- [x] **3.10b `/tars-explain` (M, spec).** E1's fixed structure, with a sequence diagram for the
  flow from 3.8: the source checks shared with diagrams, the `document` script, `.tars/explain/`,
  command and skill, hand runs.
- [ ] **3.11 `/tars-onboard` (M, spec).** O1's fixed structure, with a component diagram for the
  architecture overview. Adds the `onboarding` kind to `document.v1.json` (1.1).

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
- **Check diagram snapshots with Mermaid in CI.** The `.mmd` snapshots of 3.8 are rendered by hand
  with a global `mmdc`; nothing in `npm run check` parses them. Waits for a parser that runs in
  Node without a browser page, or an agreed dev dependency on `@mermaid-js/mermaid-cli`
  (it downloads Chromium, which the CI images would need).
- **Diagram evaluation cases.** Cases on `evals/repos/` with a subject and the items a diagram
  must and must not show, and a checker, as 3.4 and 3.7d did for MR descriptions and test gaps.
  D1 has no consistency target; waits for the hand runs of 3.9 (E35, E36) to be repeated in use
  and show a need.
- **Slice 4 in detail.** Planned into steps when slice 3 is close to done. The split discussed
  when slice 3 was planned: the `vcs` interface and GitLab adapter over a fake `glab` (V1, V2,
  V4); merge requests as targets (C6, schema minor bump); the `gitlab` renderer; posting with a
  preview (V3) and markers so a re-run updates instead of duplicating (R8); updating an MR
  description, replace or merge (M5); the GitLab end-to-end release check. Open then: the
  marker key for an inline finding (finding ids change between runs), what to do with threads
  resolved since the last post, whether an MR target fetches its refs or needs the branch
  locally, and the GitLab and `glab` versions on the team's instance.
- **Dogfood and pilot.** Two weeks of the author's own use, tuning rubric, profiles and voice, then
  one or two teammates through the private marketplace. Waits for slice 4.
- **Jira ticket reading (T3) and ticket alignment (R9).** Waits for slice 4.
- **Slice 5: `/tars-design-doc`, `/tars-adr`, `/tars-impact` (A1).** Planned into steps when
  slice 4 is close to done; they can embed diagrams from 3.8.
- **GitHub adapter.** Waits for a need.
- **Kotlin profile.** A Kotlin-only Gradle project matches the `java` profile through
  `build.gradle.kts` and gets Java rules (accepted in 1.6). A `kotlin` profile and a narrower
  `java` marker. Waits for a Kotlin project on the team.

## Housekeeping

Work on the codebase itself that no step owns. Each item says what was seen, what is known, what
is not, and the options, so it can be picked up cold.

- **Claude Code prefers skills to commands (seen in 3.3).** Its plugin reference says commands
  "have been merged into skills" and to prefer `skills/` for new plugins; `commands/` still works.
  Junie documents commands (`description`, `allowPromptArgument`) and has no `argument-hint`, and a
  TARS command is the short entry point both tools show (extension-format.md § Components). Not
  known: whether `commands/` is deprecated in Claude Code or only discouraged. Options: keep the
  command-plus-skill pattern; or drop the commands and rely on the skills' own `/tars:<name>` and
  Junie's `/<skill-name>` (the names would then be the skills', for example `tars-mr-description`).

- **Later steps to adjust after 0.4.** Commands from 2.x on take free text only (see the rules in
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
  own small change after 2.11. **3.5:** the evaluation runner has a Claude Code mode
  (`--tool claude`, E32), so the review checks can be run with `--skill review --tool claude`;
  the `/tars` checks above still need a hand run.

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

- **Claude Code adds a closing paragraph after the chat block (from 3.3 and 3.7b).** With
  `claude-haiku-5-5` at effort `low`, the MR skill (E30) and the test-gap skill (E34) are followed
  by a paragraph after the script's chat block, though the skill allows at most one line, and none
  after a `high` gap. Two wording changes in 3.7b
  removed a preamble and a misplaced gap but not the paragraph; its content was plain, not humor,
  and often useful (in E34 it repeated a broken test already in the report). **Decided:** no more
  wording changes for now. **Measured in 3.7c** on the MR baselines (testing.md § MR description
  evaluation): Junie ended in text that is not the block in 7 of 15 runs (4 summaries instead of
  the block, 3 with Junie's `### Changes` / `### Verification` trailer), so Junie is not clean as
  E31 and E33 suggested; Claude Code had text after the block in 3 of 4 saved runs. On the test-gap
  cases (3.7d): Junie 4 of 12 (3 summaries instead of the block, 1 with 5 lines after it), Claude
  Code 2 of 4, one short line each. On the four diagram runs (3.9, E35 and E36): Junie 1 of 4 (a summary
  instead of the block), Claude Code 2 of 4 before the skill said to start with the block, 0 of 1 after. On the explanation
  runs (3.10b, E37 and E38): Junie 1 of 3 (a summary instead of the block), Claude Code 0 of 4. The MR
  checker's `answer` check (3.7c) and the test-gap checker (3.7d) record this per run, so the rate
  per tool and model is measured. Only if the rate is high, or Junie does it too (both are now
  true; not acted on in 3.7c), put "your answer ends with the block" first in the reply section
  and measure again. Ending the skill on the
  script's output is not an option: in both tools the answer is the model's last message, not the
  last tool output. The rule itself (at most one line, none after a `high` gap or a blocker) stays
  until the numbers say otherwise.

- **Test gaps: unchanged code and tested code (from 3.7d).** On the test-gap cases
  (testing.md § Test-gap evaluation) no run of either tool reported `cart-summary` E2, the
  unchanged and untested `useCart.add` that the new summary reads, though the skill allows up to 5
  gaps outside the change; and on the two cases where every change is tested, 6 of 8 runs named
  the tested function for inputs its test leaves out (mostly `low`). Not known: whether the
  edge-case gaps are noise or fair (they are true), and whether `useCart` is too indirect a
  dependency to expect. Options: say in § 3 of the skill to follow one call out of the changed
  code before stopping; say that a function whose test covers the normal path is a gap only at
  `medium` or above; or relax the cases (accept `low` gaps on tested code as other gaps).

## Open questions

Decisions waiting on the user or on someone else.

- **When the author's own dogfooding starts.** It waited for GitLab; with slice 3 local, reviews
  and MR description drafts are usable after 3.4. Recommendation: start the author's own use
  after 3.4 and keep the teammate pilot for after slice 4.
