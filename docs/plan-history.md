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
