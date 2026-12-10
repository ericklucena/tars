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

## Housekeeping

Closed items, newest first.

- **Drop shell scripts and the bash 3.2 rule.** Step 0.4 found that skills run bundled Node
  scripts directly in Junie and Claude Code, so the extension needs no shell scripts
  ([extension-format.md](guidelines/extension-format.md) § Scripts). Known: the only shell file is
  the dev test runner. Remove `src/dev/test-bash.sh` and its test, `src/dev/shellcheck.ts` and its
  test, the `lint:shell` and `test:bash` scripts, the `bash-3.2` jobs in `.gitlab-ci.yml` and
  `.forgejo/workflows/ci.yml`, ShellCheck in the CI image, the bash 3.2 rule in `AGENTS.md` and
  `stack.md`, and the manual BSD-tools check in `testing.md`. Not known: whether a later step
  wants a shell wrapper after all. Options: remove now, or keep until the first release.
  Closed 2026-12-10: removed now, as listed.
