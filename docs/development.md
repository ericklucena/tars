# Development

How to set up, run, check and release TARS. What it does and why:
[guidelines/](README.md#guidelines).

## Stack in brief

Node 24 and TypeScript, bundled with esbuild into single-file scripts that ship inside the
extension. Extension content (skills, commands, subagents, profiles) is Markdown. Details:
[guidelines/stack.md](guidelines/stack.md).

## Layout

See [guidelines/architecture.md § Repository layout](guidelines/architecture.md#repository-layout).
It is confirmed by step 0.4.

## Set up and run

Arrives in step 0.1 (`npm ci`) and step 0.5 (installing the extension in Junie from this
repository as a local marketplace).

## Check a change

In order, once they exist:

1. `npm run check` (step 0.1): type check, lint, ShellCheck, docs and extension check, tests.
2. `npm run build` (step 0.1): rebuilds the bundles; there must be no diff in
   `extensions/tars/scripts/`.
3. `npm run test:bash` (step 0.3): shell scripts in the `bash:3.2` image.

## How work is organized

One step of [plan.md](plan.md) at a time, in three commands. In Claude Code they are skills that
set their own model. In Junie they are custom commands, and you choose the model yourself.

| Command | Does | Model |
|---|---|---|
| `/next-step [step-id]` | Plans the step, with a spec when needed. No code. Saves the plan, and each revision, to `.workflow/current-step.md` | Strongest (Opus in Claude Code) |
| `/implement-step` | Builds the agreed plan with tests until checks pass | Faster (Sonnet in Claude Code) |
| `/finish-step` | Runs all checks, reviews, updates docs, ticks the plan, drafts the commit message | Strongest (Opus in Claude Code) |

In Junie, type the step id after the command (`/next-step 0.2`); Junie passes it to the prompt as
user input. Confirm this on first use and correct this line if Junie expects another form. Review the diff and commit yourself after
`/finish-step`.

## Release

Before each release, run the manual checks in
[guidelines/testing.md § Before each release](guidelines/testing.md#before-each-release-manual).
The release procedure itself (versioning, tagging, publishing the marketplace) is defined in a
later step.
