# Testing

CI tests the deterministic parts on every commit. Model behaviour is tested separately by the
evaluation suite. CI runs on Linux only; there are no macOS runners.

## On every commit (GitLab CI or Forgejo Actions, Linux, Node 24)

| Layer | What it checks | Where |
|---|---|---|
| Static | Type check, lint, ShellCheck (skipped with a notice when not installed, never in CI), JSON schema and manifest validity, skill and command front matter, cross-references (every skill a command names exists, names are unique), [docs links](#docs-check) | `npm run check` |
| Unit | Config merge and validation (C3), stack detection on fixture folders (C1), guideline layer order (C2), ticket key extraction (T1), target resolution on temporary git repos (C6) | `node:test`, next to the code |
| Renderer snapshots | A fixed review JSON rendered to chat, Markdown, HTML and GitLab payloads must match the saved expected output (R6) | test vectors, see below |
| GitLab adapter | A fake `glab` first on `PATH` records calls and returns canned responses: confirmation (V3), payloads, no duplicate re-posting (R8) | no real GitLab |
| Bundle smoke | Each built script runs on Node 24 against the fixture projects | |
| macOS shell | Shell tests (`*.test.sh`) run in the `bash:3.2` image | `npm run test:bash` |

## CI

Two files describe the same pipeline: `.gitlab-ci.yml` and `.forgejo/workflows/ci.yml`. Both run
on Docker runners, only install tools and call the npm scripts below, so every check runs the same
on a laptop, on GitLab and on Forgejo. Keep them equivalent.

| Job | Image | Runs |
|---|---|---|
| `check` | `node:24-bookworm` | ShellCheck from Debian, `npm ci`, `npm run check`, `npm run check:bundles` |
| `bash-3.2` | `bash:3.2` | `bash src/dev/test-bash.sh` |

- `npm run lint:shell` runs ShellCheck on every `*.sh` that git tracks or would track. With none,
  it says so and passes. Without ShellCheck installed it fails when `CI` is set and is skipped
  with a notice otherwise, so `npm run check` works before `brew install shellcheck`.
- `npm run check:bundles` builds and fails when `extensions/tars/scripts/` differs from the
  commit, so a bundle that was not rebuilt and committed cannot merge. Locally it fails until the
  rebuilt bundles are committed.
- `npm run test:bash` runs every `*.test.sh` with the `bash` on `PATH` and passes when there are
  none. A script `x.sh` is tested by `x.test.sh` next to it; a test is any bash script that exits
  non-zero on failure. Only the `bash-3.2` job and macOS's `/bin/bash` guarantee bash 3.2; a newer
  bash first on `PATH` does not.
- GitLab runs merge request pipelines when a merge request is open and branch pipelines
  otherwise, so a push does not start two. Forgejo runs on pushes to `main` and on pull requests.
  The Forgejo `bash-3.2` job installs `git` and `nodejs` first, because the checkout action needs
  Node and the image has none.
- Neither pipeline uses secrets.

## Docs check

`npm run check:docs` (`src/dev/check-docs.ts`, never bundled) fails when the docs point at
something that is not there. It runs from the repository root and takes no options.

- **Files:** `README.md` (when it exists), `AGENTS.md` and every `*.md` under `docs/`, except
  `docs/plan-history.md`.
- **Markdown read:** fenced blocks (three or more backticks or tildes) are skipped; indented
  blocks are not, because nested list items use four-space indents. Inline code spans are removed
  before links are read.
- **Links:** inline links, images and `[id]: target` definitions. Targets with a URI scheme or a
  leading `/` are skipped. The path is percent-decoded, resolved against the linking file, and
  must exist; one that leaves the repository is a problem.
- **Anchors:** checked when the target is a `.md` file, against its ATX headings. An anchor must
  exist in both slug styles, so it works on GitHub-style renderers (VS Code, JetBrains) and on
  GitLab. `github`: lowercase, drop everything but letters, marks, numbers, `_`, space and `-`,
  spaces become `-`. `gitlab`: the same, then runs of `-` collapse. Repeated slugs get `-1`,
  `-2`. Setext headings and HTML anchors are not supported.
- **Agent index:** in `docs/agent-index.md` a code span is a path when it has no whitespace, does
  not start with `/` and contains `/` or `.`. It must exist; a `*` path is checked up to the
  folder before the star. Every top-level folder that git lists (ignored ones are skipped) must
  start at least one such path.
- **Output:** one `file:line: problem` per line, sorted by file then line. Problems:
  - `link target not found`
  - `link leaves the repository`
  - `anchor not found`
  - `anchor differs between GitHub and GitLab`
  - `path not found`
  - `top-level folder not in the agent index` (reported at line 1)
  Then `check-docs: <n> files, no problems` (exit 0) or `check-docs: <k> problems` (exit 1).
  Exit 2 with a message on stderr when the check cannot run.

## Test vectors

Review JSON files used by the renderer and validator tests are test vectors. A vector is never
edited to make a test pass: if the vector is wrong, fix it in its own change and say why.

## Before each release (manual)

1. **macOS check** on the author's Mac: shell wrappers and the `git` and `glab` paths. Covers BSD
   `sed`, `date` and similar, which the `bash:3.2` image does not.
2. **Evaluation suite:** fixture repositories with seeded defects in every category, for Java and
   React. Records recall, false positives and stability across repeated runs against the N1
   targets. Kept out of per-commit CI because it costs model usage and varies between runs.
   Results are stored to compare versions.
3. **GitLab end-to-end:** post a review and a description to a sandbox project on the self-hosted
   GitLab, re-run, and confirm comments are updated, not duplicated.
