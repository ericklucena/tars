---
name: next-step
description: Plan the next unchecked step of docs/plan.md, or a given step id. Spec and plan only, no code.
disable-model-invocation: true
argument-hint: "[step-id]"
allowed-tools: Bash(grep *) Bash(head *) Bash(git status *) Bash(ls *)
model: sonnet
---

Follow the instructions in `docs/workflow/next-step.md`. Step id: $ARGUMENTS

Next unchecked steps:
!`grep -s -n -- "- \[ \] \*\*" docs/plan.md | head -n 3 | grep . || echo "No unchecked step found"`

Working tree:
!`git status --short || true`

Plan in progress:
!`ls .workflow/current-step.md 2>/dev/null || echo "none"`
