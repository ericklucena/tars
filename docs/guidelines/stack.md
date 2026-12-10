# Stack

Tools TARS is built with, why, and what is deliberately not used.

## Used

| Tool | Why |
|---|---|
| Node 24 | Runtime for all scripts. Matches the frontend half of the team, JSON-native, built-in `fetch`, and Mermaid's renderer is Node. |
| TypeScript | Types for the schemas and the adapter interface. Free, since the scripts are bundled anyway. |
| esbuild | Bundles each script into one file that ships in the extension, so users run nothing like `npm install`. |
| `node:test` | Node's built-in test runner. No test framework dependency. |
| ShellCheck | Lint for the few shell scripts. |
| `bash:3.2` Docker image | Runs shell scripts with the bash version macOS ships, since CI has no macOS runners. |
| `glab` | GitLab CLI. Handles self-hosted hosts and authentication, so TARS stores no tokens. |
| GitLab CI | CI on Linux runners. |

The linter and formatter are chosen in step 0.1 and added here.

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
