# TARS: development plan

Tick steps here (`- [x]`) as they are finished; `/case:finish` does it. `/case:next` starts the
first unchecked one.

This file holds what is ahead: roadmap, the open slices, **Later**, **Housekeeping**, **Open
questions** and **Small changes**. Finished slices and closed housekeeping items move word for
word to [plan-history.md](plan-history.md), under the same step ids. Requirement ids (C1, R2, …)
are in [guidelines/product.md](guidelines/product.md).

## Roadmap

    Slice 0  Foundation      ──▶ an empty TARS extension installs in Junie from this repo; checks run in CI
    Slice 1  Core            ──▶ /tars reports config, stacks and guideline layers correctly on sample repos
    Slice 2  Review          ──▶ /tars-review writes validated JSON at three levels, rendered to chat, Markdown and HTML, measured against N1
    Slice 3  Local commands  ──▶ MR description drafts, test gaps, diagrams, explanations and guides, all without GitLab
    Slice 4  GitLab          ──▶ reviews and MR descriptions posted to real MRs on the self-hosted GitLab, no duplicates
    Slice 5  Architecture    ──▶ design docs, ADRs and impact analysis grounded in the code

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

- **`/tars fix` loops in headless Junie (from 3.15, extension-format.md E49).** Both runs of
  `Use the tars-router skill: fix F1` re-read files and re-ran scripts (34 and 12 script calls)
  and never showed a preview; calling `tars-fix` directly works. A `yes` sent to a stopped session
  then edited the file with no preview shown, so "no edit before a yes" rests on the model
  following the skill. Not known: the interactive CLI and the IDE. Not run in Junie: `no`,
  an already-fixed finding, an unknown id. In Claude Code (E48) the fixed unknown-id reply and the
  `Routing to /tars-fix.` line were reworded. Options: treat it with the `/tars` entry point item
  below; try the router without a second skill read; check in the IDE first.

- **`/tars` entry point in Junie (seen in 3.13, extension-format.md E44, E45).** Not known: whether
  the Junie IDE plugin differs from the CLI. Seen with `gpt-6-luna` at low effort: (1) `/tars humor
  60` wrote the personal config without the confirmation `tars-config` requires (N2) and kept
  repeating dry runs; E17 had it asking, so check `Use the tars-config skill: humor 60` alone to
  tell a router effect from a config-skill one; (2) a routed skill's reply is replaced by Junie's
  `### Changes` summary, so the `Routing to` line is lost (the same cause as the housekeeping item
  below on short brainstorms); (3) the tie question (rule 5) was never reached in either tool,
  so it is unchecked; a request that really fits two commands is needed. Options: a no-write
  rule in `tars-config` when it cannot ask (it would reply `Not changed: I can't ask here.`), or
  accept it in headless runs. Also, the scripts' error `invalid config; /tars shows the problems`
  (`src/bin/*.ts`, their tests and `architecture.md`) should now say `/tars status`.

- **A short brainstorm that Junie does not show (seen in 3.12).** A summary of at most 24 lines is
  shown in chat and not saved. In both Junie runs (extension-format.md E43) the final answer was
  Junie's own summary, not the chat block, so the content of an unsaved summary never reached the
  user. This is the reply-after-block rate of the entry below, but here it loses content, not only
  tidiness. Options: save every summary and keep the 24-line rule only for what chat shows; save
  by default in Junie only; or wait for the rate fix. Decide after the user's own interactive run.

- **Onboarding runs: two skill gaps (seen in 3.11).** E39 and E40 (extension-format.md) ran
  `/tars-onboard go` on `react-vite`, `java-spring`, `mixed` and an empty folder in both tools:
  all saved. Seen: (1) Claude Code added a paragraph after the block or the fixed line in 2 of 5
  runs, and Junie ended in its own summary for `mixed` and with a `### Changes` trailer for
  `java-spring`, the same rate as the other skills (see the entry above on the reply after the
  block). (2) The skill counts `.junie/` as a project file, so a Junie run cannot test the "no
  files to describe" reply; the check is Claude Code only. Options: leave out `.junie/` and
  `.claude/` TARS-install files from "no file to describe"; decide on folders as sources (3.11,
  option C) from what the guides cite; wait for the reply-after-block fix.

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

- **Logic bugs rated `major` (from the logic cases).** On `java-spring/logic` and
  `react-vite/logic` (testing.md § Evaluation suite) Junie gave a matched seed its severity in 31%
  of matches, Claude Code in 71%; many of Junie's were `major` for a `blocker`. With no other
  blocker the verdict then reads "Fix before merging." instead of "Do not merge.". Look again after
  a full run before changing the skill's severity table or wording.
- **Rules cited that do not fit (from the logic cases).** Some findings no rule describes cite a
  specific rule instead of `baseline/general` (a disabled order button as
  `baseline/correctness#missing-empty-case`), so the reader may think a guideline backs them. The
  scorer does not measure it on these cases beyond rule agreement. Same: measure again first.

## Open questions

Decisions waiting on the user or on someone else.

- **When the author's own dogfooding starts.** It waited for GitLab; with slice 3 local, reviews
  and MR description drafts are usable after 3.4. Recommendation: start the author's own use
  after 3.4 and keep the teammate pilot for after slice 4.

## Slice 4: MR descriptions for people

- [x] **4.1 Approach, questions and known issues in the MR schema (spec) (M).** A new major
  version of `mr-draft` and `mr` adds a required `approach` (prose: before, after, the key
  decision), reviewer `questions`, `knownIssues` and a reading-order `start`, and makes `changes`
  optional; the types, checks and vectors follow, and M1 is rewritten.
  [notes](../.case/notes.md#41-approach-questions-and-known-issues-in-the-mr-schema)
  > Schemas moved to v2 (2.0) and v1 was deleted. Questions live in the reviewer guide, and skip
  > entries carry a note. The Ticket section stays until 4.2. The roadmap still calls GitLab
  > "Slice 4"; renumbering it was left out of this step.
- [x] **4.2 Render a description sized to the change (spec) (M).** The Markdown and chat renderers
  write the new sections and choose a short form for small changes: summary, testing and one line
  of risk, the ticket inline, with no empty Ticket section and `changes` folded into `<details>`
  when present. [notes](../.case/notes.md#42-render-a-description-sized-to-the-change)
  > The script saves the form (schema 2.1): short at most 100 lines in 3 files, ignored and binary
  > files not counted, and only when the draft has nothing beyond summary, approach and testing.
  > The Ticket section is gone in both forms; the ticket is a line at the top of the summary.
- [x] **4.3 The skill writes for a reader and asks for the reason (spec) (M).** Rewrite
  `tars-mr-describe` around the reader: who reads it, a realistic example, the approach and
  questions, and one question to the author when the commits and note give no reason, with a
  fixed chat line when it cannot ask. README and the skill's document test follow.
  [notes](../.case/notes.md#43-the-skill-writes-for-a-reader-and-asks-for-the-reason)
  > The question uses the question tool only; with no tool (one-shot runs), `no questions` or
  > "Draft without it", the skill drafts and ends with the fixed reason line, which the eval
  > checker does not count. The example is a neutral login change, not TARS's own /tars-fix.
- [x] **4.4 An optional diagram in the approach, and its before (spec) (M).** An optional
  `approach.diagram` embeds a `diagram.v1` definition (`sequence` or `component`), and
  `approach.before`, only with it and of the same kind, renders the pair as Before / After; both
  are validated and file-checked as explanations do, and allowed only in the full form.
  [notes](../.case/notes.md#44-an-optional-diagram-in-the-approach-and-its-before)
  > Diagrams sit in a top-level `diagrams` key (draft 2.1, saved 2.2), at most 10 parts each. A before
  > may cite changed files, old paths of renames included, as they are; other files are read on disk.
  > Edge labels are now quoted in every Mermaid flowchart: a bracket in one did not parse.
- [x] **4.5 An optional ER diagram for migrations (spec) (S).** An optional
  `deployment.diagram`, `er` only, shows the tables and relations a migration changes, in
  Migrations and deployment.
  [notes](../.case/notes.md#45-an-optional-er-diagram-for-migrations)
  > The key is `diagrams.deployment` (draft 2.2, saved 2.3), not `deployment.diagram`: `deployment`
  > stays a string. It needs deployment notes and at least one source, read on disk like the
  > approach's; a dropped table cites its migration file.
- [x] **4.6 Evaluate the new descriptions (M).** Extend `evals/mr-cases` with expectations for
  the form, the approach and each diagram place, add a small case that must get no diagram, a
  restructured-flow case, and a migration case, and run both tools as a new baseline in
  testing.md. [notes](../.case/notes.md#46-evaluate-the-new-descriptions)
  > `refund-untested` is the migration case; `page-size` and `stock-check` are new. The checker
  > adds `form` and `diagrams` and counts the reason line. `stock-check` was corrected after scoring
  > (only `OrderPlacementTest.java`, `fix` accepted); the rescore and the run findings go to 4.7–4.9.
- [x] **4.7 Accept SQL column types in ER diagrams (spec) (S).** `diagram.v1` refuses an
  attribute type with a space or a comma (`DECIMAL(12, 2)`), which lost every Junie
  `refund-untested` run in the 4.6 baseline; widen the type or normalise it for Mermaid's ER
  grammar, checked with `mmdc`, and bump the schema.
  [notes](../.case/notes.md#47-accept-sql-column-types-in-er-diagrams)
  > The schema (1.1) takes the type as the code writes it, at most 60 characters; `erType` writes a
  > form Mermaid parses (spaces dropped or `_`, `<` `>` as `~`). The comma, dot, `~` and final `?`
  > rest on a check with `mmdc` 12.2.0, not on Mermaid's documentation.
- [x] **4.8 Make the draft rules on focus and empty lists hard to miss (spec) (S).** Runs were
  refused for a missing `reviewerGuide.focus`, empty `skip` or `questions` lists and `deployment`
  given as an object; say each rule once beside its key in the skill, and make the script's
  refusal say what to write so the one retry fixes it.
  [notes](../.case/notes.md#48-make-the-draft-rules-on-focus-and-empty-lists-hard-to-miss)
  > The skill now lists the keys every draft has, small changes included, with `focus` and
  > `evidence` as `[]` when empty. Refusals of those keys, of `null` and of empty optional lists say
  > what to write; the script still accepts none of these forms itself.
- [ ] **4.9 Draw the approach diagram and its before when they belong (spec) (S).** Give
  `diagrams` a bullet in the skill's key list with its trigger questions, lead the diagram rules
  with the triggers, then rescore 4.6 on the corrected `stock-check` case and run a new baseline
  that measures 4.7 to 4.9 together.
  [notes](../.case/notes.md#49-draw-the-approach-diagram-and-its-before-when-they-belong)

## Small changes
