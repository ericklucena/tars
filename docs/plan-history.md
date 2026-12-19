# TARS: plan history

The finished slices and closed housekeeping items of [plan.md](plan.md), moved here word for word.
Step ids are the ones commit messages cite. This is a record of what was decided and found at the
time; where it differs from the guidelines or the code, those win.

## Slice 0: Foundation

When this slice is done, the repository builds, runs its checks locally and in CI, the extension
formats of Junie and Claude Code are confirmed and written down, and an empty `tars` extension
installs in Junie from a local marketplace.

- [x] **0.1 Node project skeleton (S, spec).** `package.json` (ESM, `engines.node >= 24`),
  `tsconfig.json`, an esbuild build that bundles each entry in `src/` into
  `extensions/tars/scripts/`, `node:test` setup, and a linter and formatter (choose in the spec:
  for example Biome alone, or ESLint with Prettier). npm scripts: `build`, `test`, `lint`,
  `typecheck`, `check` (all of them). One trivial script and test to prove the pipeline. Record the
  choices in `guidelines/stack.md` and the commands in `development.md`.
- [x] **0.2 Docs check (M).** `src/dev/check-docs.ts` (not bundled into the extension), run by
  `npm run check`. Fails with `file:line: problem` when a relative link or `#anchor` in
  `README.md`, `AGENTS.md`, `docs/` (except `plan-history.md`) or `docs/workflow/` does not
  resolve, when a path in `docs/agent-index.md` does not exist, or when a top-level folder is
  missing from the agent index. Tests for its parsing functions.
- [x] **0.3 CI pipeline and shell checks (S).** `.gitlab-ci.yml` on Linux runners: `npm ci`,
  `npm run check`, `npm run build` with a no-diff check on bundles, ShellCheck, and a job running
  shell scripts in the `bash:3.2` image (`npm run test:bash`). Depends on the open question about
  runners.
- [x] **0.4 Extension format spike (M, spec).** Read `JetBrains/junie-extensions`, the Junie
  extension, command, subagent and guideline docs, and the Claude Code plugin docs. In a scratch
  folder outside this repository, build a throwaway extension with one skill, one command, one
  subagent and one bundled Node script. Install it in Junie from a local marketplace and in Claude
  Code. Check whether Junie CLI can run non-interactively, and whether skills and commands can call
`node <script>` directly (see Open questions: shell scripts). Output: new
  `guidelines/extension-format.md` with the confirmed layout, manifest formats and a compatibility
  table (skill, command, subagent, hook, script: Junie / Claude Code), and an update to the
  repository layout in `guidelines/architecture.md`. No throwaway code is committed.
- [x] **0.5 Empty installable extension (S).** `.claude-plugin/marketplace.json` and
  `extensions/tars/` in the layout from 0.4 (one manifest for both tools; no `.junie-extension/`),
  with a stub `/tars` command that hands off to a skill, which runs the `version` bundle as
  `node ../../scripts/version.mjs`. Extend the docs check to the extension: manifests are valid,
  front matter has the required keys, every skill or subagent a command names exists, names are
  unique, command names are `tars` or `tars-*`, commands set `allowPromptArgument: true` and have
  no `$` placeholder, and no skill or command body uses `${CLAUDE_*}` (rules in
  `guidelines/extension-format.md`). Installs in Junie and Claude Code from this repository as a
  local marketplace.

## Slice 1: Core

When this slice is done, every later command can rely on loaded config, detected stacks,
resolved guidelines, a target and a place to write output, and `/tars` shows them.

- [x] **1.1 Config schema and loader (M, spec).** `schemas/config.v1.json`, the two-level merge
  and validation with errors that name the key (C3). Spec covers every key and its default. Likely
  adds a YAML parser, bundled.
- [x] **1.2 Stack detection (S).** Detection from marker files, several stacks per repo, `stacks`
  override (C1). Fixture folders for Spring Boot, Jersey, React with Vite, a mixed repo and an
  unknown one.
- [x] **1.3 Guideline resolution (M, spec).** The three layers and their precedence, and the
  record of sources each output carries (C2). Spec covers which project files are read and the
  shape of the resolved result.
- [x] **1.4 Rule format and baseline profile (M, spec).** The rule file format and rule
  references (R4), their check in `npm run check:docs`, and the language-neutral `profiles/baseline`.
- [x] **1.5 React profile (S).** `profiles/react-vite` rules in the format agreed in 1.4.
- [x] **1.6 Java profiles (M, spec).** `profiles/java` (the language rules both
  frameworks share), `profiles/java-spring` and `profiles/java-jersey`, in the format agreed in 1.4.
- [x] **1.7 Output store (S).** Writing to `.tars/<type>/<timestamp>-<slug>.<ext>` and creating
  `.tars/.gitignore` on first write (C5).
- [x] **1.8 Target resolution (M).** Working tree, branch against base, commit range, and default
  base branch detection (C6). MR targets come in slice 3. Tests on temporary git repos.
- [x] **1.9 Voice and project-context skills (S, spec).** The `voice` skill with the humor bands
  (C4) and the `project-context` skill that calls the scripts from 1.1–1.3.
- [x] **1.10 `/tars` command (M, spec).** Shows config in effect, detected stacks and guideline
  layers, and changes a setting (C7). Verified on the fixture repositories and run in Junie.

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
- [x] **2.14 HTML renderer (S).** The `html` renderer, written to `.tars/reviews/`; the reply
  names the file and how to open it, the script opens nothing. Snapshot test.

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
- [x] **3.11 `/tars-onboard` (M, spec).** O1's fixed structure, with a component diagram for the
  architecture overview. Adds the `onboarding` kind to `document.v1.json` (1.1).
- [x] **3.12 `/tars-grill` (M, spec).** A command and skill that interview the user, one question
  at a time, to brainstorm or plan a feature, a change or a design. It reads the code first and
  asks only what the code does not answer, pushes on a weak or vague answer, and ends with a
  summary of decisions, open questions and next steps. The spec settles, before any build: whether
  Junie CLI can ask a follow-up question and wait for the answer in the middle of a run (read
  Junie's documentation; if it cannot, the command's Junie form is agreed with the user); the
  inputs (the typed topic, a path or a ticket key); how a session ends; and the saving rule below.
  Adds a requirement id to `product.md`.
  - **Saving depends on size.** The summary is shown in chat when it fits the chat block limit
    (N9, 24 lines). A longer one is saved under `.tars/` and the chat shows its head and the path.
    The spec decides the output folder, whether it is a new `brainstorm` kind of
    `document.v1.json` (a schema minor bump, renderers and snapshots, as 3.11) or plain Markdown the
    skill writes, and whether saving asks first (a write inside `.tars/` needs no confirmation).
    If this makes the step go over about 400 lines of main code, split saving into 3.13.
  - Hand runs in Claude Code and Junie, recorded in `extension-format.md`.
- [x] **3.13 `/tars` as the entry point (S, spec).** `/tars <text>` routes a free-text request to
  the TARS skill that does it, so a user need not know the command names. Today `/tars` is the
  config command only (C7); that stays.
  - **Agreed so far.**
    - `/tars` with no text, or `help`, shows the options: each command with its one-line job and
      an example. C7's default job (the status block) moves to `/tars status`, so C7 and the docs
      change in this step.
    - A text that names a setting, `status` or `reset` goes to `tars-config`, as now
      (`/tars humor 60`).
    - A text that fits a command (review, MR description, test gaps, diagram, explain, onboard,
      grill) goes to that skill with the text, and the reply says which one in one line
      (`Routing to <skill>.`). The routed skill keeps its own confirmations and writes.
    - A text that fits none is answered by the model in the `tars-voice` tone, with no routing
      line and nothing saved.
  - **The spec settles, before any build.**
    - Where the routing table lives (a `tars-router` skill, or inside `tars-config`), and whether
      a script handles the exact cases (a leading verb, a config key) so only free text reaches
      the model.
    - The exact wording of the options list and the routing line.
    - What happens on a tie between two skills (one question, or the closest).
    - A check that fails when a skill is missing from the table, so a new skill cannot be
      unreachable through `/tars`.
    - The requirement id in `product.md`, and the Junie CLI form (a command needs text, so `help`
      is the Junie way to see the options).
  - Hand runs in Claude Code and Junie, recorded in `extension-format.md`.

- [x] **3.14 Skills are the commands (M, spec).** Junie's IDE offers every skill as `/<skill-name>`
  (seen by the author), and Claude Code offers it as `/tars:<skill-name>`. The seven commands that
  only say "use skill X with the text typed" add nothing but the short name and CLI autocomplete,
  which is no longer a requirement. Remove them and give the skills the short names. Keep `/tars`,
  the routing and configuration entry point.
  - **Proposed, to agree first.**
    - Rename the skills to the command names: `tars-review`, `tars-explain`, `tars-diagram`,
      `tars-mr-describe`, `tars-onboard`, `tars-grill`, `tars-test-gaps`. The skills `tars-router`,
      `tars-config`, `tars-voice` and `tars-project-context` keep their names.
    - Delete `commands/tars-*.md` except `commands/tars.md`.
    - Move into each skill what its command held: the `argument-hint` (already on the skills) and,
      for onboarding, the sentence that the guide covers the whole project whatever text follows.
  - **The spec settles, before any build.**
    - The new skill names, since every reference to the old ones changes (a skill has one name).
    - Each skill's `description`: it ends in `Use for /tars-review.` and the like; check that each
      still names the right call.
    - The router table (`tars-router`) and the options list of `/tars help`, which show command
      names and examples.
    - Junie with no text after a skill: the IDE is expected to run it, the CLI does not
      (extension-format.md § Components). Record the IDE result as a new E-entry.
  - **Change.** Skill folders and front matter; `tars-*` references in skills, subagents, the
    router, scripts' messages and their tests; the validator's command rules (names, placeholders,
    `tars-*` references stay for the one command left); `extension-format.md` (components table,
    rules 2 to 5, validator table); `product.md`, `architecture.md`, `testing.md`,
    `agent-index.md`, `README` and the evaluation runner's task text (`--skill` names and the
    `/tars:<name>` calls of E24, E32, E37 and E39). Old entries in `extension-format.md` stay as
    history. Closes the housekeeping item *Claude Code prefers skills to commands*.
  - **Size.** Mostly renames and reference edits, little new text; if the references to evaluation
    cases and baselines under `evals/` make it bigger, split the evaluation edits into 3.14b.
  - Hand run in Junie (IDE, if available, otherwise CLI with text) and Claude Code: each renamed
    skill called by its new name, and `/tars review my branch` still routes to it.
  - Closed 2026-12-15: built as proposed; the validator needed no change. The Junie IDE runs of
    `/tars-explain` and `/tars-grill` with no text and of `/tars-onboard` are still to do (E46).

- [x] **3.15 `/tars-fix` (M, spec).** A skill and a `finding` script: `/tars-fix F2` reads the
  finding from the newest saved review (or a named one), relocates its evidence in the code,
  checks it still holds, shows the change and edits only after a yes, then runs the nearest
  tests (R10). One finding per call; the saved review is not changed.
  - Closed 2026-12-15: built as agreed, with the router's leading word `fix` counting only when a
    finding id follows. Hand runs are E48 and E49; `/tars fix` in Junie is in Housekeeping.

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
- [x] **4.9 Draw the approach diagram and its before when they belong (spec) (S).** Give
  `diagrams` a bullet in the skill's key list with its trigger questions, lead the diagram rules
  with the triggers, then rescore 4.6 on the corrected `stock-check` case and run a new baseline
  that measures 4.7 to 4.9 together.
  [notes](../.case/notes.md#49-draw-the-approach-diagram-and-its-before-when-they-belong)
  > The diagram rules now open with their triggers and `diagrams` has its own bullet; the JSON
  > example stays without a diagram. 4.6 was rescored on the corrected case. The 4.9 baseline saved
  > every run; the misses left are a Housekeeping item.

## Slice 5: Jira

- [x] **5.1 Check the Jira REST read and the credentials handling (spec) (S).** With a real read-only scoped token (`read:jira-work`), confirm in a throwaway script: the `api.atlassian.com/ex/jira/<cloudId>` read of one issue, the size and shape of a reply (ADF description), and the errors for a bad token, a missing issue and a site the user cannot read. In Junie and Claude Code, confirm a script reads a file in the user's home folder and what a deny rule for it does. Recorded as E-entries in extension-format.md.
  > The token is read by a script from a credentials file; the `cloudId` comes from the user (`tracker.cloudId`), since `_edge/tenant_info` did not answer for the author's site (E50).
  > A Claude Code `Read` deny rule stops the model's file tools and `cat`, not `node -e`; Junie has no deny, only `ask` (E54, E55).
  > Not run: a ticket the user cannot browse, scope and expiry errors, unscoped tokens, ADF tables and code, interactive runs. Acceptance criteria were in no named field on the one ticket read.
- [x] **5.2 Specify ticket reading (spec) (S).** Agree and write into product.md (T3, R9, N3) and architecture.md: the credentials file (location, fields, permission check) and the setup the user follows to create it by hand (no script), what is read (summary, description, acceptance criteria) and its bounds, the ticket record's fields, the unavailable states (no ticket key, no credentials, rejected or expired token, not found, unreachable) and the wording each shows in reviews and MR descriptions.
  > Written as the design of slice 5 in architecture.md § Ticket reading, marked not built; nothing in it exists until 5.3 to 5.5 add it.
  > No `jira-login` script: the user creates the credentials file by hand from a documented recipe, and the old 5.3 was removed.
  > No `tracker.acceptanceField` and no comments are read; alignment problems go in a separate `mismatches` list (fields in 5.6).
- [x] **5.3 Ticket record schema and ADF-to-text (M).** `schemas/ticket.v1.json` and a converter from Atlassian's document format to bounded plain text, with vectors.
  > The record carries `schemaVersion` and `tool` like every saved file; bounds count code points and the description marker counts inside the 6000.
  > Hidden characters (zero-width, bidirectional) are dropped from all ticket text; the ADF converter lives in the `tracker/jira` adapter, the bounds in core.
  > Nothing is wired yet: the script and the `tickets` output type are 5.4.
- [x] **5.4 `ticket` script over a fake Jira (M).** Reads the credentials file (refusing one other users can read), takes the `cloudId` from the same file, fetches the issue, writes the record under `.tars/` and prints only the record or the unavailable state. Never prints the token, not even in errors. Tested against a local fake HTTP server; bundle smoke.
  > The `cloudId` is a key of the credentials file (`email`, `token`, `cloudId`), not `tracker.cloudId`; there is no `no-cloud-id` state and the config schema is unchanged.
  > The script takes `--key` from the caller and has no override of the API address, so its bundle smoke covers only the states before the request; the client is tested against a local fake server.
  > `readAndSave` is in core so a test can reach it; an unreadable credentials file is `credentials-invalid`.
- [x] **5.5 `tars-ticket` skill (S).** Runs the `ticket` script for the key from the `scope` script and reports the state agreed in 5.2. Works in Junie and Claude Code; asks nothing, never reads the credentials file, and writes only in `.tars/`. The README gets the Jira setup (creating the credentials file, the deny rule) and `/tars` shows whether tickets can be read.
  > A helper skill with `user-invocable: false`: Claude Code's model loads it, Junie lists it too; it takes the key from the caller, the typed text or `scope`, and replies with the script's message (and the summary on a read).
  > `/tars` shows a `Tickets:` line computed from the credentials file alone; it cannot say whether Jira accepts the token. The README has the setup, the cloud id wording and the Claude Code deny rule.
  > Hand runs in both tools (E57 to E59) covered only the states before the request and two placeholder-credential requests; no real read, and `/tars-ticket` was not typed in Junie.
- [x] **5.6 Ticket alignment in the review schema (M).** Bump `review` to the next `schemaVersion`: `ticketAlignment` gains `checked` (with what was compared) beside `not-run` and `skipped`. The `review` script, the chat, Markdown and HTML renderers and their vectors follow, and the guidelines note the bump.
  > `review` is 1.3 and `review-draft` 1.2: `checked` has `ticket`, `compared` (1 to 10) and `mismatches` (0 to 10, kinds `unmet`, `partial`, `beyond`); mismatches are not findings and do not change the verdict.
  > `review --ticket <record>` (inside `.tars/tickets/`) supplies the ticket and must go with a `checked` draft; the HTML page shows the ticket address as text, not a link.
  > The Jira link comes from `tracker.baseUrl`; without it `url` is `null` and the key shows plain.
- [x] **5.7 Check the change against the ticket at `standard` and `deep` (M).** `tars-review` at `standard` and `deep` runs `tars-ticket` and compares the change with the acceptance criteria (R9); when the ticket cannot be read it records `skipped` with the reason from 5.2.
  > `standard` checks the ticket too (user decision); `quick` never does. At `standard`, `no-key` and `no-credentials` leave the key out, so a project without Jira sees nothing new.
  > `review` is 1.4 and `review-draft` 1.3, descriptions only; the `deep` default reason for an absent key is now `the review did not record a ticket check`. The `ticket` script's line has `file` for `review --ticket`.
  > Hand runs (E60, E61) covered the skipped and silent states; the `checked` path awaits the real-site check in 5.9. A chat footer `..` found there was fixed.
- [x] **5.8 Use the ticket in MR descriptions (M).** A ticket read counts as knowing the reason (4.3), so the skill asks less, and the summary can link the ticket's title; an unread ticket behaves as today.
  > `mr --ticket <record>` (inside `.tars/tickets/`, key must match the change's) puts the title in the ticket line as `[ABC-123: title](link)`; `mr` is 2.4 with `ticket.summary`, null without a record.
  > A read ticket that says why counts as the reason, so the skill neither asks nor adds the reason line; a task-only ticket does not. `no-key` and `no-credentials` stay silent; other states end the reply with their message once.
  > The shared record reader moved to `src/core/tickets/file.ts`. The hand run with a real ticket awaits 5.9.
- [x] **5.9 Evaluate and release-check ticket reading (S).** Evaluation cases with a fixture ticket record, a checker for the `deep` alignment and the MR reason, and a manual release check against the real Jira Cloud site, added to testing.md.
  > Fixture ticket records (`ticket.json`) in two review cases and two MR cases; `eval-score` adds alignment scores (checked, recall, false mismatches) with no target yet; `eval-mr-check` adds `ticketTitle` and `reason`.
  > The `ticket` script has no address override, so the runner places the record and tells the task to use it: the runs do not cover the `tars-ticket` call or Jira. No baseline run was made.
  > The real-site check is item 4 of the manual release checks in testing.md; it has not been run. The review case is `customer-filter-ticket`, on new clean code.
- [x] **5.10 Read the acceptance criteria field and merge it with the description (M).** Writers keep acceptance criteria in the description or in a separate Jira field, often split; the review compared the change with the description only, and a ticket with no criteria showed its title twice.
  > `tracker.acceptanceField` (config 1.2, a custom field id) adds that field to the one request; the ticket record is 1.1 with `acceptance`. One real ticket (E62) had one summary sentence in the field and a list of 15 tests in the description, so the field adds to the description and never replaces it.
  > `compared` merges the field, the description's criteria and its requirements; over 10, related ones are grouped, never dropped, and the cap stays 10. A title-only `compared` renders as `Compared with the ticket's title only.` (Markdown, HTML), `against the ticket's title only` (chat) and `title only` (table row).
  > Not run end to end: a review of BASILISK-1103 with the field set. E51 found no criteria field on another site, so the id is per site and unset by default.

## Housekeeping

Closed items, newest first.

- **Slice 5 design questions (from 5.2).** Closed 2026-12-18, answers in
  [architecture.md](guidelines/architecture.md) § Ticket reading:
  - Where reading lives: a shared `tars-ticket` skill, so the bounds and the unavailable wording
    live once.
  - The saved record: written to `.tars/tickets/`, fetched fresh each run, never reused.
  - The `cloudId`: `tracker.cloudId` in config, no lookup (`_edge/tenant_info` did not answer for
    the author's site, E50).
  - Other token sources: the credentials file only; an environment variable when CI needs one.
  - Ticket alignment: a separate `mismatches` list, fields in 5.6.
  - Keeping the model away from the file: the skill never reads it, the script never prints it;
    a Claude Code deny rule helps, Junie has none, and code the model runs is not covered (E54,
    E55).
  - Also decided: no login script, the user creates the file by hand; the adapter is
    `tracker/jira` behind a core `TicketReader`; comments are not read; 10 seconds, no retry.

- **Claude Code prefers skills to commands (seen in 3.3).** Its plugin reference says commands
  "have been merged into skills" and to prefer `skills/` for new plugins; `commands/` still works.
  Junie documents commands (`description`, `allowPromptArgument`) and has no `argument-hint`, and a
  TARS command is the short entry point both tools show (extension-format.md § Components). Not
  known: whether `commands/` is deprecated in Claude Code or only discouraged. Options: keep the
  command-plus-skill pattern; or drop the commands and rely on the skills' own `/tars:<name>` and
  Junie's `/<skill-name>` (the names would then be the skills', for example `tars-mr-description`).
  Closed 2026-12-15: dropped the seven thin commands in 3.14 and kept `/tars`.

- **Drop shell scripts and the bash 3.2 rule.** Step 0.4 found that skills run bundled Node
  scripts directly in Junie and Claude Code, so the extension needs no shell scripts
  ([extension-format.md](guidelines/extension-format.md) § Scripts). Known: the only shell file is
  the dev test runner. Remove `src/dev/test-bash.sh` and its test, `src/dev/shellcheck.ts` and its
  test, the `lint:shell` and `test:bash` scripts, the `bash-3.2` jobs in `.gitlab-ci.yml` and
  `.forgejo/workflows/ci.yml`, ShellCheck in the CI image, the bash 3.2 rule in `AGENTS.md` and
  `stack.md`, and the manual BSD-tools check in `testing.md`. Not known: whether a later step
  wants a shell wrapper after all. Options: remove now, or keep until the first release.
  Closed 2026-12-10: removed now, as listed.

## Small changes

- [x] **S1 Retire the old workflow prompts (S).** Delete `docs/workflow/` and the `*-step`
  wrappers, and point `AGENTS.md`, the agent index, `docs/development.md` and this plan at
  `/case:next`, `/case:implement` and `/case:finish` (CASE 4.3).
  > Also deleted the plan's Ground rules, which `.case/project.md` and CASE now cover. The docs
  > check reads top-level folders from git's index, so the deletions had to be staged before it
  > passed. No install instructions for CASE in `docs/development.md` yet.
