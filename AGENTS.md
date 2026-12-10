# Instructions for coding agents

This is `tars` (TARS Ain't Regular Skills), an extension set for Junie and Claude Code that makes
code reviews, merge request descriptions, codebase explanations and design work consistent and
direct. It is built mostly with Claude Code and used mostly in Junie.
Read the guidelines before writing code; they are the source of truth for this repository.

## Where things are decided

- `docs/guidelines/`:
  - [product.md](docs/guidelines/product.md): what TARS does, requirement by requirement.
  - [architecture.md](docs/guidelines/architecture.md): parts, layers and what may depend on what.
  - [stack.md](docs/guidelines/stack.md): tools, versions, and what is deliberately not used.
  - [testing.md](docs/guidelines/testing.md): test layers, CI, release checks.
- **To find things fast:** [docs/agent-index.md](docs/agent-index.md) maps each area to its files,
  guideline sections and tests. It points, it does not decide; keep it current when a folder or
  area is added or moved.
- **What outranks the guidelines:** the extension formats owned by others.
  1. Junie's extension, command and guideline formats (`junie.jetbrains.com/docs/<page>.html`,
     listed in `junie.jetbrains.com/llms.txt`, and the `JetBrains/junie-extensions` repository).
     The old `jetbrains.com/help/junie` addresses redirect to the docs root. What was confirmed
     by running both tools is in `docs/guidelines/extension-format.md`.
  2. The Claude Code plugin, skill and subagent formats (code.claude.com/docs).

  Read the vendor's documentation, never guess a file location or key from memory. If it is
  unavailable or unclear, say so and ask. When a vendor format and the guidelines disagree,
  report it instead of picking silently.
- [docs/archive/brainstorm.md](docs/archive/brainstorm.md) is a record of how the design was
  reached. It decides nothing; where it differs from the guidelines, the guidelines win.

## Rules that are easy to break

- **TARS asks before writing anywhere but `.tars/`.** Any write to the user's project outside
  `.tars/`, or to GitLab or Jira, shows a preview and waits for confirmation.
- **Renderers are scripts, never the model.** The model produces JSON; Node scripts turn it into
  chat, Markdown, HTML or GitLab output.
- **Built bundles** (`extensions/tars/scripts/`) are never edited by hand; rebuild them with
  `npm run build`.
- **Shell scripts run on macOS bash 3.2 and BSD tools as well as on Linux.** Keep them thin wrappers.
  No associative arrays, `mapfile`, `${var,,}`, `sed -i` without a suffix, `grep -P`, or GNU-only
  `date` and `readlink` flags.
- **A schema change changes its version.** Any change to `schemas/*.json` bumps `schemaVersion`
  and is noted in the guidelines.
- **No secrets** in config, output, fixtures or logs. Authentication belongs to `glab` and the Jira
  integration.
- **Only the `vcs` adapter knows about GitLab.** Core code and skills talk to the adapter.
- **Only stack profiles name a stack.** Skills, commands and core code stay language-neutral.

## Working style

- Work one step of `docs/plan.md` at a time: `/next-step` plans it (no code), `/implement-step`
  builds the approved plan, `/finish-step` checks, reviews and closes it. Do not start the next
  step on your own.
- The three prompts are in `docs/workflow/`. Claude Code runs them from `.claude/skills/`, Junie
  from `.junie/commands/`. Run one only when the user asks for it.
- `/next-step` saves its plan, and each revision of it, to `.workflow/current-step.md` (ignored
  by git), so a step can be planned in one tool or session and built in another. `/finish-step`
  deletes it.
- `docs/plan.md` holds only what is ahead; finished slices are in `docs/plan-history.md`.
- Do not stage, commit or push unless asked; the user reviews the diff and commits. Never push.
- Keep changes reviewable: about 400 changed lines of main code per step. Main code is
  TypeScript in `src/` and extension content (skills, commands, subagents, profiles, templates).
  Tests, evaluation fixtures, built bundles and docs are not counted. Propose a split for
  anything bigger.
- Design work that the guidelines do not specify is agreed with the user before it is built:
  a command's or skill's inputs, outputs, files written and confirmation points; a schema's
  fields; a script's options, output and exit codes; any user-visible wording. Propose, agree,
  then build. The agreed spec goes into the guidelines in the same change.
- Run `npm run check` before proposing a commit.
- When a change needs a guideline change, update the guideline in the same change.
- Commit messages follow Conventional Commits and cite the step id, for example
  `feat(review): severity rubric (1.3)`.
