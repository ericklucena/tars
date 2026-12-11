# Testing

CI tests the deterministic parts on every commit. Model behaviour is tested separately by the
evaluation suite. CI runs on Linux only; there are no macOS runners.

## On every commit (GitLab CI or Forgejo Actions, Linux, Node 24)

| Layer | What it checks | Where |
|---|---|---|
| Static | Type check, lint, JSON schema validity (`schema.test.ts` compiles every `schemas/*.json` under strict Ajv), [docs links](#docs-check), and the [extension check](extension-format.md#extension-check) (manifests, front matter, names, cross-references) | `npm run check` |
| Unit | Config merge and validation (C3), stack detection on fixture folders (C1), guideline layer order (C2), ticket key extraction (T1), target resolution on temporary git repos that ignore the developer's git configuration (C6) | `node:test`, next to the code |
| Renderer snapshots | A fixed review JSON rendered to chat, Markdown, HTML and GitLab payloads must match the saved expected output (R6) | test vectors, see below |
| GitLab adapter | A fake `glab` first on `PATH` records calls and returns canned responses: confirmation (V3), payloads, no duplicate re-posting (R8) | no real GitLab |
| Bundle smoke | Each built script runs on Node 24 against the fixture projects in `evals/repos/` | |

## CI

Two files describe the same pipeline: `.gitlab-ci.yml` and `.forgejo/workflows/ci.yml`. Both run
on Docker runners, only install tools and call the npm scripts below, so every check runs the same
on a laptop, on GitLab and on Forgejo. Keep them equivalent.

| Job | Image | Runs |
|---|---|---|
| `check` | `node:24-bookworm` | `npm ci`, `npm run check`, `npm run check:bundles` |

- `npm run check:bundles` builds and fails when `extensions/tars/scripts/` differs from the
  commit, so a bundle that was not rebuilt and committed cannot merge. Locally it fails until the
  rebuilt bundles are committed.
- GitLab runs merge request pipelines when a merge request is open and branch pipelines
  otherwise, so a push does not start two. Forgejo runs on pushes to `main` and on pull requests.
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
edited to make a test pass: if the vector is wrong, fix it in its own change and say why. The
review vectors are in `src/core/review/vectors/`.

The renderer tests compare each vector's chat block and Markdown file with the saved outputs in
`src/core/review/render/expected/`. `TARS_UPDATE_EXPECTED=1 npm test` rewrites them; a missing
file fails the test. A change to an expected file is reviewed like code.

## Evaluation suite

Measures the review against the N1 targets ([product.md](product.md#non-functional-requirements)).
It runs model reviews, so it is not part of CI. Built in 2.7 (cases and scorer); the runner that
produces results is 2.8.

**Layout.** The fixtures in `evals/repos/<repo>/` are folders, not git repositories: the **base** of
a case. A case is `evals/cases/<repo>/<case>/`: `case.json` and `files/`, the changed and added
files in full, at their project paths. `buildCaseRepo` (`src/dev/eval/repo.ts`) makes a temporary
git repository with the base (only the files git would keep, so build output such as `target/`
is left out; `.gitignore` ignores `evals/repos/*/target/`) on `main` and branch `<case>` with `files/` copied over it and the
`deleted` paths removed. Identity and dates are fixed and the developer's git configuration is
ignored, so the commits are the same on every build. The bases add no `README.md`, `AGENTS.md`,
`CLAUDE.md` or `CONTRIBUTING.md`. Biome ignores `evals/repos/*/src` and `evals/cases/*/*/files`:
the fixture code breaks rules on purpose.

**`case.json`** (checked by `src/dev/eval/case.ts`; no schema file, the format is only for dev tools):

| Key | Required | What it holds |
|---|---|---|
| `description` | yes | one line; also the branch's commit message |
| `deleted` | no | project paths removed on the branch |
| `expected` | yes | the seeded defects; empty for a clean case |
| `acceptable` | no | fair findings that were not seeded: neither recall nor a false positive |

An entry has `id` (`E1`, `E2`, … in `expected`; `A1`, … in `acceptable`; unique), `severity`
(required for a seed, optional for an acceptable entry), `file`, `startLine`, `endLine`, `side`,
`evidence` (verbatim; `…` allowed as in the review script), `rules` (one or more accepted bundled
rule references) and `summary` (one line). Unknown keys are refused. A seed's severity is its
rule's `Severity` unless the `summary` says why it differs. `src/dev/eval/cases.test.ts` builds
every case on each `npm test` and checks that each entry's lines lie inside one hunk on its side,
its evidence is in those lines, its rules exist, and the branch changes something.

**What counts as a match.** A finding matches an entry when it has the same `file` and `side`
(a finding with no lines matches nothing), its lines overlap the entry's lines widened by 3 on
each side, and its severity is at most one step from the entry's (blocker, major, minor, nit; an
acceptable entry with no severity takes any). Rule and area are not part of it. Assignment is one
to one and independent of the order of findings: entries in case order, `expected` before
`acceptable`; each takes the free matching finding with the largest overlap of the unwidened
ranges, then the smallest gap, then the lowest finding number. A free finding that would match a
taken entry is a **duplicate**; any other free finding is a **false positive**.

**Scores**, per level over all runs of all cases at that level:

| Score | Definition | Target |
|---|---|---|
| Recall | matched blocker and major seeds / blocker and major seeds × runs | `standard` 70%, `deep` 80%, none at `quick` |
| Stable blockers | blocker seeds found in at least ⌈0.8 × runs⌉ runs of their case / blocker seeds | all, at every level |
| False positives per run | unmatched findings / runs, also by severity | none yet |
| Duplicates per run, severity exact, rule agreement | duplicates / runs; matched findings with the seed's severity; matched findings whose `rule` is in the seed's `rules` | none |

Recall with no blocker or major seeds is `—`.

**The scorer.** `node src/dev/eval-score.ts <results> [--cases <dir>] [--json]`. It reads
`<results>/<repo>/<case>/*.json`, each a saved review, and `--cases` (default `evals/cases`);
all reviews of a case must share one level. It writes nothing. Exit 0 prints the report (with
`--json`, `{ levels, cases }`); a score under its target is marked `BELOW` and does not change the
exit code. Exit 2, with `eval-score: <message>` on stderr: the results folder is missing or holds
no review, a review is not valid (`<file>: not a valid review: <problem>`), a case has no
`case.json` (`<repo>/<case>: no case.json in <dir>`), a case has reviews at two levels, a
`case.json` is invalid (`<repo>/<case>/case.json: <problem>`), or an option is unknown.

```
eval-score: evals/results/2026-12-10 (6 cases, 30 runs)

quick (6 cases, 30 runs)
  recall, blockers and majors   62% (93/150)   no target at quick
  stable blockers               5/6   target: all  BELOW
  false positives per run       0.8 (blocker 0.1, major 0.5, minor 0.2, nit 0.0)
  duplicates per run            0.1
  severity exact                71%
  rule agreement                64%

java-spring/discount (5 runs, quick)
  E1  blocker  5/5  DiscountRepository.java:17  Discount code concatenated into SQL.
  false positives:
    run-2.json  F3  major  OrderService.java:51  Possible null order
```

The cases are in `evals/cases/`: `java-spring/discount` and `refund`, `react-vite/reviews` and
`checkout`, each with several seeds, and a clean `rename` case per repository for false positives.

## Before each release (manual)

1. **macOS check** on the author's Mac: the bundled scripts' `git` and `glab` calls, since CI has
   no macOS runners.
2. **[Evaluation suite](#evaluation-suite):** fixture repositories with seeded defects, for Java and
   React. Records recall, false positives and stability across repeated runs against the N1
   targets. Kept out of per-commit CI because it costs model usage and varies between runs.
   Results are stored to compare versions.
3. **GitLab end-to-end:** post a review and a description to a sandbox project on the self-hosted
   GitLab, re-run, and confirm comments are updated, not duplicated.
