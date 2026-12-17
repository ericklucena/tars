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

Needs Node 24 or later. Run `npm ci` once.

**Install the extension from this repository** (the repository folder is the marketplace):

- Junie: `/extensions`, Marketplaces, add the repository folder as a local marketplace, then
  install `tars` at project scope in the project where you want it. Local marketplaces refresh
  when Junie starts.
- Claude Code: `/plugin marketplace add <repository folder>`, then
  `/plugin install tars@tars` (project scope). For one session without installing:
  `claude --plugin-dir extensions/tars`.

Then run `/tars status`: it answers `TARS <version>` and the settings. `/tars` alone lists the
commands; in Junie CLI type some text after it (`/tars help`), since the CLI does not run a
command with nothing after it.

| Script | Does |
|---|---|
| `npm run build` | Bundles each `src/bin/<name>.ts` into `extensions/tars/scripts/<name>.mjs` |
| `npm run typecheck` | `tsc`, no output |
| `npm run lint` | Biome: lint, format check, import order |
| `npm run format` | Biome with fixes applied |
| `npm test` | `node:test` on `src/**/*.test.ts` |
| `npm run check:docs` | Docs links, anchors and agent-index paths ([rules](guidelines/testing.md#docs-check)) |
| `npm run check:bundles` | Builds, then fails if `extensions/tars/scripts/` differs from the commit. For CI |
| `npm run check` | typecheck, lint, check:docs and test. Read-only: it does not build |

Evaluation (costs model usage, about two hours for a full run): `node src/dev/eval-run.ts --model <id>`;
[how it works](guidelines/testing.md#evaluation-suite). Add `--skill mr` to run the MR description
skill instead, and `--tool claude` to run in Claude Code instead of Junie. MR descriptions saved from
runs are checked with `node src/dev/eval-mr-check.ts <results>`;
[how it works](guidelines/testing.md#mr-description-evaluation).

Try it: `node extensions/tars/scripts/version.mjs` prints the name and version as JSON.

## Check a change

In order, once they exist:

1. `npm run check`: type check, lint, docs check, extension check, tests.
2. `npm run build`: rebuilds the bundles; there must be no diff in `extensions/tars/scripts/`
   beyond what you changed. CI enforces it with `npm run check:bundles`.

## How work is organized

One step of [plan.md](plan.md) at a time, with the commands of the CASE plugin in Claude Code.
Its settings for this repository (the check, the size budget, the docs to keep current, the
extra checks) are in `.case/project.md`.

| Command | Does |
|---|---|
| `/case:next [step-id or text]` | Plans the step, with a spec when needed. No code. Text that is not a step id is added to the plan's `## Small changes` first. Saves the plan, and each revision, to `.case/current-step.md` |
| `/case:implement` | Builds the saved plan with tests until `npm run check` passes |
| `/case:finish` | Runs the checks, has a fresh subagent review the diff, updates the docs, ticks the plan, drafts the commit message |
| `/case:plan <idea or file>` | Turns a brainstorm into slices and steps of the plan. Plans no step |

CASE runs in Claude Code only. In Junie there are no step commands: follow `AGENTS.md` and
`docs/plan.md` by hand. Review the diff and commit yourself after `/case:finish`.

## Release

Before each release, run the manual checks in
[guidelines/testing.md § Before each release](guidelines/testing.md#before-each-release-manual).
The release procedure itself (versioning, tagging, publishing the marketplace) is defined in a
later step.
