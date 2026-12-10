# finish-step

Run all checks, review the diff, update the docs, tick the plan, draft a commit message.

## Before you start

Run these and read the output:

- `git status --short`
- `git diff --stat`
- `cat .workflow/current-step.md 2>/dev/null` (the agreed plan)

## Instructions

Step being closed: the step id the user gave, if any. Otherwise take it from
`.workflow/current-step.md`, or infer it from the changes and the first unchecked step in
`docs/plan.md`, and say which you chose.

Go through this in order, fixing what fails before moving on. Commands marked with a step id do
not exist until that step adds them; skip them before then and say so.

1. `npm run check` (step 0.1): type check, lint, ShellCheck, docs check, extension check (step 0.5),
   unit and snapshot tests. All green. A test that fails and then passes on a rerun is either
   fixed now or recorded in `docs/plan.md` § Housekeeping, and the report says so.
2. Built bundles are untouched by hand: `npm run build` (step 0.1) leaves no diff in
   `extensions/tars/scripts/`.
3. Project-specific checks:
    - every shell script passes ShellCheck and runs in the `bash:3.2` image (`npm run test:bash`,
      step 0.3), and uses no GNU-only flags;
    - a changed file in `schemas/` has a bumped `schemaVersion` and a note in the guidelines;
    - extension content follows the vendor format (read the vendor docs for anything new);
    - no secrets, tokens or real hostnames in fixtures, snapshots or docs;
    - no GitLab knowledge outside the `vcs` adapter, no stack names outside profiles.
4. Review the whole diff, untracked files included, against the agreed plan and the rules in
   `AGENTS.md`. Check that tests cover the cases the plan listed and that nothing was built
   beyond the plan. Fix what you find and list it.
5. If behaviour differs from the guidelines, update them. If the step was split or reshaped,
   update the plan to match.
6. Bring the docs that point up to date. The docs check proves only that what they name exists;
   whether it is still true is this review:
    - a new or moved folder, entry point or area: `docs/agent-index.md`;
    - a change to structure or data flow: the architecture page;
    - a new or changed TARS command or behaviour users notice: `README.md`;
    - a new or changed npm script: `docs/development.md`;
    - a new document: a row in `docs/README.md`.
   "Nothing to change" is a fine outcome; say so.
7. Tick the step in `docs/plan.md`. If it was the last open step of its slice, move the whole slice
   word for word to `docs/plan-history.md`; a closed housekeeping item moves there too.
8. Delete `.workflow/current-step.md`.

Then report:

- the checklist: passed, or what you fixed
- review findings, and what you did about each
- docs updated and why, or "none needed"
- what I should look at before committing (for example: run the command in Junie, a rendered
  review, a payload sent to the fake `glab`); offer to run it
- changed lines as main / tests / other, counting untracked files and leaving out built bundles
  and lockfiles
- a commit message in Conventional Commits citing the step id, with a short body

Do not stage, commit or push. I review the diff and commit myself.
