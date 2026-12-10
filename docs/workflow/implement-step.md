# implement-step

Build the plan agreed with `/next-step`, with tests, until the checks pass. Does not commit or
tick the plan.

## Before you start

Run these and read the output:

- `git status --short`
- `cat .workflow/current-step.md 2>/dev/null` (the agreed plan)

## Instructions

Extra instructions from the user, if any, apply on top of the plan.

1. Find the agreed plan: `.workflow/current-step.md`, plus any changes I asked for after it in
   this conversation. Running this command agrees to the plan; any open question I did not answer
   takes its recommendation. That is what you build. If there is none, stop and tell me to run
   `/next-step`.
2. Implement it, writing tests alongside the code: the cases the plan lists, edge cases included.
   Write the agreed spec into the guidelines in the same change.
3. Respect the rules the plan names and the rest of `AGENTS.md`, in particular:
    - nothing written outside `.tars/`, or to GitLab or Jira, without a preview and confirmation;
    - renderers are scripts, never the model;
    - never edit `extensions/tars/scripts/` by hand, rebuild it;
    - shell scripts work on macOS bash 3.2 and BSD tools;
    - a schema change bumps its version;
    - no secrets anywhere;
    - only the `vcs` adapter knows about GitLab, only stack profiles name a stack.
4. If the plan turns out wrong or incomplete, a vendor format disagrees with it, or the step would
   go well over ~400 lines of main code, stop and explain what you found. Do not improvise a
   different design.
5. Keep going until `npm run check` passes (ShellCheck and the docs check join it in steps 0.3
   and 0.2; until then, run what exists and say so). Do not commit, do not tick the step, and do
   not start the next one.
6. Finish with: what changed, any deviation from the plan and why, what I should look at, and
   "Run /finish-step when ready."
