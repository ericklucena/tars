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
    Slice 2  Review          ──▶ /tars-review writes validated JSON at three levels, rendered to chat and Markdown, meeting N1
    Slice 3  GitLab and MR   ──▶ reviews and MR descriptions posted to real MRs on the self-hosted GitLab, no duplicates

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
- [ ] **1.10 `/tars` command (M, spec).** Shows config in effect, detected stacks and guideline
  layers, and changes a setting (C7). Verified on the fixture repositories and run in Junie.

## Later

Wanted but not planned into steps yet. Each says what it is and what it waits for.

- **Guidelines in subfolders.** `AGENTS.md` and `CLAUDE.md` below the project root (both vendors
  read them for files in that folder). Not read since 1.3: a review would have to apply each one
  only to changed files under its folder. Waits for the review steps in slice 2.
- **Slices 2 and 3 in detail.** Planned into steps when slice 1 is close to done.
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

- **Run the shared skills in both tools (from 1.9).** `tars-voice` and `tars-project-context`
  pass the extension check, but were not run in Claude Code or Junie: the `claude` CLI was not on
  the shell `PATH`, and a Junie run needs a trusted scratch project and model usage. Expected on
  `evals/repos/mixed`: 7 project, 16 stack and 6 baseline sources in the `guidelines` script's
  order, and the `guidelines.extra: not found: docs/missing.md` warning under `Warnings:`; with
  `voice.humor: 90`, a reply starting `Humor at 90%. Running at 75.` Also try
  `user-invocable: false` in Junie: if it is ignored, the two skills can be hidden from Claude
  Code's menu. Natural moment: the Junie run of 1.10.

## Open questions

Decisions waiting on the user or on someone else.

None.
