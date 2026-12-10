---
name: implement-step
description: Build the plan agreed with next-step, with tests, until the checks pass. Does not commit or tick the plan.
disable-model-invocation: true
argument-hint: "[extra instructions]"
allowed-tools: Bash(git status *) Bash(cat *)
model: sonnet
---

Follow the instructions in `docs/workflow/implement-step.md`. Extra instructions: $ARGUMENTS

Working tree:
!`git status --short || true`

Agreed plan:
!`cat .workflow/current-step.md 2>/dev/null || echo "No saved plan. Look for one in this conversation."`
