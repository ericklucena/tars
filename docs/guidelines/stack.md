# Stack

Tools TARS is built with, why, and what is deliberately not used.

## Used

| Tool | Why |
|---|---|
| Node 24 | Runtime for all scripts. Matches the frontend half of the team, JSON-native, built-in `fetch`, and Mermaid's renderer is Node. |
| TypeScript 7 | Types for the schemas and the adapter interface. Free, since the scripts are bundled anyway. Version 7 is the native `tsc`, used only to type check (`noEmit`). |
| esbuild | Bundles each script into one file that ships in the extension, so users run nothing like `npm install`. |
| Biome | One tool for lint, format and import order on TS and JSON. Markdown is left alone. Chosen over ESLint with Prettier: one dependency, one config, and strict `tsc` covers most of what type-aware lint rules would. |
| `node:test` | Node's built-in test runner. No test framework dependency. |
| ShellCheck | Lint for the few shell scripts. Installed from Debian in CI and with your package manager locally (`brew install shellcheck`); skipped with a notice when missing outside CI. |
| `bash:3.2` Docker image | Runs shell scripts with the bash version macOS ships, since CI has no macOS runners. |
| `glab` | GitLab CLI. Handles self-hosted hosts and authentication, so TARS stores no tokens. |
| GitLab CI or Forgejo Actions | CI on Linux runners with the Docker executor. Both pipeline files are kept equivalent; see [testing.md § CI](testing.md#ci). |

## TypeScript

- Node 24 runs `.ts` files directly by erasing types, so tests and dev tools run from `src/` with
  no compile step. Only esbuild produces output.
- So only erasable syntax: no `enum`, `namespace` or constructor parameter properties.
  `erasableSyntaxOnly` enforces it. Imports of local files use the `.ts` extension.
- `src/bin/<name>.ts` is one script entry, bundled to `extensions/tars/scripts/<name>.mjs`
  (`.mjs` so Node treats it as ESM wherever it is installed). `src/core/` is library code,
  `src/dev/` is dev tooling that is never bundled. Tests sit next to the code as `*.test.ts`.
- Bundles are not minified and have no sourcemaps, so they stay readable and identical on every
  build. The build deletes old `.mjs` bundles first, so a removed entry leaves nothing behind.
- Versions of dev dependencies are pinned exactly and `package-lock.json` is committed. There are
  no runtime dependencies.

## Shell scripts

Thin wrappers only; logic lives in Node. Every shell script must run on macOS bash 3.2 and BSD
tools as well as on Linux:

- no associative arrays, `mapfile`, `readarray` or `${var,,}` / `${var^^}`
- no `sed -i` without a suffix argument
- no `grep -P`
- no GNU-only `date`, `readlink`, `stat` or `find` flags

## Not used

| What | Why not |
|---|---|
| Python | One script language is enough, and Node wins on the points above. |
| Runtime npm dependencies in users' environments | Everything ships bundled. |
| A custom MCP server | `glab` covers GitLab. Revisit only if it proves limiting. |
| Windows support | The team uses Linux and macOS. |
