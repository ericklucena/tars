- Plan: docs/plan.md
- History: docs/plan-history.md
- Prepare: npm run format
- Check: npm run check
- Generated:
  - extensions/tars/scripts/** (npm run build)
  - package-lock.json
- Main: src/**, extensions/tars/**
- Tests: src/**/*.test.ts, src/**/vectors/**, src/**/render/expected/**, evals/**
- Size budget: 400
- Ask before: new dependencies
- Docs:
  - docs/guidelines/ (behaviour differs from them, or the step agreed a spec they will hold)
  - docs/agent-index.md (a folder, entry point or area is added or moved)
  - docs/guidelines/architecture.md (structure or data flow changes)
  - README.md (a TARS command or behaviour users notice is added or changes)
  - docs/development.md (an npm script is added or changes)
  - docs/README.md (a document is added)

## Next
A step that touches extension content (`extensions/tars/`, `.claude-plugin/`) reads the vendor
docs `AGENTS.md` names, Junie's and Claude Code's, and `docs/guidelines/extension-format.md`;
never recall a format, file location or key. When a vendor format and the guidelines disagree,
list it under Open questions.

Test kinds: unit (`node:test`, next to the code), renderer snapshot, fake-`glab` adapter, bundle
smoke, evaluation fixture. Edge cases to cover where they apply: empty diffs, binary and renamed
files, repositories matching several stacks or none, missing `glab` or authentication, invalid
config, branch names without a ticket key.

## Implement
Before writing code, re-read `AGENTS.md` § Rules that are easy to break. A vendor format that
disagrees with the plan is a finding: stop.

## Finish
Extra checks:
- no shell scripts: scripts are Node, run as `node <file>`;
- a changed file in `schemas/` has a bumped `schemaVersion` and a note in the guidelines;
- extension content follows the vendor format (read the vendor docs for anything new);
- no secrets, tokens or real hostnames in fixtures, snapshots or docs;
- no GitLab knowledge outside the `vcs` adapter, no stack names outside profiles.

A check that is flaky (fails, then passes on a rerun) is fixed now, or recorded as an item in
`docs/plan.md` § Housekeeping; the report says which.

Look at: offer to run what shows the change working: the command in Junie or Claude Code, a
rendered review, a payload sent to the fake `glab`.
