# Agent index

A lookup table for coding agents. Find the area you are working on and open only what it lists.
This page **points**; it does not decide. The rules are in [AGENTS.md](../AGENTS.md) and the
guidelines.

The repository holds only docs and workflow files so far. Areas are added here as the steps in
[plan.md](plan.md) create them.

## Where does it go?

| You are adding… | Put it in | Read first |
|---|---|---|
| A requirement or behaviour change | `docs/guidelines/product.md` | [product.md](guidelines/product.md) |
| A structural decision | `docs/guidelines/architecture.md` | [architecture.md](guidelines/architecture.md) |
| A tool or dependency | `docs/guidelines/stack.md` | [stack.md](guidelines/stack.md) |
| A test layer or release check | `docs/guidelines/testing.md` | [testing.md](guidelines/testing.md) |
| A change to the development workflow | `docs/workflow/` | [AGENTS.md](../AGENTS.md) § Working style |

## Areas

### Development workflow

| | |
|---|---|
| Entry points | `/next-step`, `/implement-step`, `/finish-step` |
| Prompts | `docs/workflow/next-step.md`, `docs/workflow/implement-step.md`, `docs/workflow/finish-step.md` |
| Claude Code wrappers | `.claude/skills/next-step/SKILL.md`, `.claude/skills/implement-step/SKILL.md`, `.claude/skills/finish-step/SKILL.md` |
| Junie wrappers | `.junie/commands/next-step.md`, `.junie/commands/implement-step.md`, `.junie/commands/finish-step.md` |
| Permissions | `.claude/settings.json` |

### Planning and decisions

| | |
|---|---|
| Plan | `docs/plan.md`, `docs/plan-history.md` |
| Guidelines | `docs/guidelines/` |
| Design record (decides nothing) | `docs/archive/brainstorm.md` |

## Generated files: never edit by hand

| File | Source | Regenerate |
|---|---|---|
| `extensions/tars/scripts/` (arrives in 0.1) | `src/` | `npm run build` |

## Checks

| Command | What it proves |
|---|---|
| `npm run check` (arrives in 0.1) | Types, lint, ShellCheck, docs and extension check, tests |
| `npm run build` (arrives in 0.1) | Bundles build, and match what is committed |
