# TARS: plan history

The finished slices and closed housekeeping items of [plan.md](plan.md), moved here word for word.
Step ids are the ones commit messages cite. This is a record of what was decided and found at the
time; where it differs from the guidelines or the code, those win.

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
