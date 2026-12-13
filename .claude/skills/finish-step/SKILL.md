---
name: finish-step
description: Run all checks, review the diff, update the docs, tick the plan, draft a commit message.
disable-model-invocation: true
argument-hint: "[step-id]"
allowed-tools: Bash(git status *) Bash(git diff *) Bash(cat *)
model: sonnet
---

Follow the instructions in `docs/workflow/finish-step.md`. Step id: $ARGUMENTS

Working tree:
!`git status --short || true`

Diff summary:
!`git diff --stat || true`

Agreed plan:
!`cat .workflow/current-step.md 2>/dev/null || echo "No saved plan. Look for one in this conversation."`
