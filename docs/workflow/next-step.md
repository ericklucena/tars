# next-step

Plan the next unchecked step of `docs/plan.md`, or a given step id. Spec and plan only, no code.

## Before you start

Run these and read the output:

- `grep -n -- "- \[ \] \*\*" docs/plan.md | head -n 3` (the next unchecked steps)
- `git status --short` (the working tree)
- `ls .workflow/current-step.md 2>/dev/null` (a plan already in progress)

## Instructions

1. Pick the step: the step id the user gave, if any, otherwise the first unchecked step. If the
   working tree has uncommitted changes from another step, or `.workflow/current-step.md` holds a
   plan for a different step, stop and tell me.
2. Read the step in `docs/plan.md`, then what it touches: the guidelines that apply, the vendor
   extension formats if the step touches extension content (read the vendor docs, do not recall
   them), and the existing code it builds on.

This command plans only: do not write or change code, tests or guidelines. The plan may be built
by another model, so it must be detailed enough to build without re-deriving the design.

3. If the step needs something the guidelines do not specify, start with a **spec to agree**.
   For a command or skill: inputs, outputs, files written, confirmation points, and the wording
   the user sees. For a schema: fields, types, required keys, version. For a script: options,
   output, exit codes, errors. Keep it short, and say where in the guidelines it will be written.
4. Then reply with the plan:
    - **Files** to create or change, by area (`src/` module, extension skill, command, subagent,
      profile, schema, test), with new types and signatures and where each piece is wired in.
    - **Tests**, by kind (unit, renderer snapshot, fake-`glab` adapter, bundle smoke, evaluation
      fixture), each with its cases, edge cases included: empty diffs, binary and renamed files,
      repos matching several stacks or none, missing `glab` or authentication, invalid config,
      branch names without a ticket key, bash 3.2 behaviour.
    - **Interfaces**: schemas, config keys, script options and the vcs adapter operations involved.
    - **Rules this step touches**, from `AGENTS.md` and the guidelines, and how the code will
      respect each. Name only those that apply.
    - **Guideline changes**, including the agreed spec.
    - **Docs that point**: changes to `docs/agent-index.md`, diagrams or the README.
    - **New dependencies**, each with the reason.
    - **Estimated changed lines**, main code / tests; over 400 of main code, propose a split.
    - **Conflicts** between the step, the guidelines and the vendor formats.
    - **Open questions** that need my answer before building.
5. Write the plan (spec included) to `.workflow/current-step.md`, headed with the step id, in
   the same turn as the reply, before I agree. Rewrite it after each change I ask for, so it
   always matches the last plan in the conversation. Open questions stay in it with your
   recommendation; if I run `/implement-step` without answering them, the recommendations apply.
6. End with: "Reply with changes, or run /implement-step when ready."
