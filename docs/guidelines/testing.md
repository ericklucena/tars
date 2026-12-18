# Testing

CI tests the deterministic parts on every commit. Model behaviour is tested separately by the
evaluation suite. CI runs on Linux only; there are no macOS runners.

## On every commit (GitLab CI or Forgejo Actions, Linux, Node 24)

| Layer | What it checks | Where |
|---|---|---|
| Static | Type check, lint, JSON schema validity (`schema.test.ts` compiles every `schemas/*.json` under strict Ajv), [docs links](#docs-check), and the [extension check](extension-format.md#extension-check) (manifests, front matter, names, cross-references) | `npm run check` |
| Unit | Config merge and validation (C3), stack detection on fixture folders (C1), guideline layer order (C2), ticket key extraction (T1), target resolution on temporary git repos that ignore the developer's git configuration (C6), every evaluation case built and checked against what it expects (reviews and MR descriptions) | `node:test`, next to the code |
| Renderer snapshots | A fixed review JSON rendered to chat, Markdown, HTML and GitLab payloads must match the saved expected output (R6) | test vectors, see below |
| GitLab adapter | A fake `glab` first on `PATH` records calls and returns canned responses: confirmation (V3), payloads, no duplicate re-posting (R8) | no real GitLab |
| Fake Jira | The Jira client runs against a local `node:http` server: request path and headers, each status, a redirect that is not followed, a timeout, a dropped connection, a reply that is not JSON; the token is in no outcome (T3, T4). The built `ticket` script has no way to point at it, so its smoke covers the states before the request | no real Jira |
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
review vectors are in `src/core/review/vectors/`, the MR description vectors in
`src/core/mr/vectors/`, the test-gap vectors in `src/core/test-gaps/vectors/`, the diagram vectors in `src/core/diagram/vectors/`, the document vectors (saved explanations, guides and brainstorm summaries) in `src/core/document/vectors/`.

The renderer tests compare each vector's chat block, Markdown file and HTML file with the saved
outputs in `src/core/review/render/expected/` (MR descriptions: `src/core/mr/render/expected/`; test gaps:
`src/core/test-gaps/render/expected/`; documents: `src/core/document/render/expected/`).
`TARS_UPDATE_EXPECTED=1 npm test` rewrites them; a
missing file fails the test. A change to an expected file is reviewed like code.

Diagram snapshots (`src/core/diagram/render/expected/*.mmd`) are Mermaid source. No parser runs in
Node without a browser page, so nothing in `npm run check` proves that Mermaid accepts them. They
are rendered by hand with Mermaid's CLI when a renderer or a vector changes
(`mmdc -i <file>.mmd -o <scratch>/<file>.svg`, `@mermaid-js/mermaid-cli` installed globally, not a
dependency of the repository), and the change says which version passed them. 3.8: all six
rendered with `mmdc` 12.2.0, and the escaped characters (`"`, `#`, `;`, `<`, `>`, `|`) appear as
themselves in the SVG. 4.7: `er.mmd` again with `mmdc` 12.2.0, with the types of `erType`
(`DECIMAL(12,2)`, `timestamp_with_time_zone`, `List~String~` drawn as `List<String>`).

## Evaluation suite

The review's evaluation; the [MR description evaluation](#mr-description-evaluation) follows it. Measures the review against the N1 targets ([product.md](product.md#non-functional-requirements)).
It runs model reviews, so it is not part of CI. Cases and scorer: 2.7; runner: 2.8.
A full run (every case, 5 runs) is made at each level step, with the same model and effort so
scores compare, and before each release. Smaller runs while changing a skill
(`--case … --runs 1`) are checks, not results: they go to a folder outside `evals/results/`.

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

**Ticket cases (5.9).** A case folder may hold `ticket.json`, a valid ticket record
([schemas/ticket.v1.json](../../schemas/ticket.v1.json); `url` null or an `example.invalid`
address) whose key is in the case's `description`, which is the branch's commit message. `case.json`
then needs `alignment`, and `alignment` is refused without a `ticket.json`:

| Key | What it holds |
|---|---|
| `alignment.mismatches` | the mismatches the review should report; `[]` when the change meets the ticket. Entries: `id` (`M1`, `M2`, …, unique), `kind` (`unmet`, `partial`, `beyond`), `file`, `startLine` and `endLine` (both or neither), `summary` (one line) |

A review's mismatch matches an entry when `kind` and `location.file` are equal and, when both have
lines, the lines overlap the entry's widened by 3 on each side; with lines on neither or one side
only kind and file count. Assignment is one to one, entries in case order, each taking the free
matching mismatch with the largest overlap, then the smallest gap, then the lowest number; a free
mismatch is **false**. The review's `findings` of a ticket case are scored as for any case
(`expected` seeds and `acceptable` entries); the two ticket cases (`java-spring/customer-filter-ticket`,
a change that misses its ticket's case-insensitive match (`unmet`) and newest-first order
(`partial`), and `java-spring/rename-ticket`, a rename that meets its ticket) are clean code with
no seeds.

| Score (`standard` and `deep`, over the runs of cases with `alignment`) | Definition | Target |
|---|---|---|
| Checked | runs whose `ticketAlignment.status` is `checked` / runs | none yet |
| Mismatch recall | matched expected mismatches / expected mismatches × runs; `—` with none expected | none yet |
| False mismatches per run | unmatched mismatches / runs, the clean case included | none yet |

`eval-score` prints them as a section `ticket alignment (<level>, <n> cases, <n> runs)` after the
level blocks, and `--json` adds `alignment` (one entry per level) and a per-case `alignment`; with
no case that has a ticket, the output is as before. `quick` runs are not scored for alignment.

**How the ticket reaches a run, and what that leaves out.** The `ticket` script has no address
override ([architecture.md](architecture.md#ticket-reading)), so a run cannot read a fake Jira.
For a case with a `ticket.json` the runner saves the record in the case repository as
`.tars/tickets/20261218T000000Z-<KEY>.json` (git-ignored) and adds to the task, after a blank line,
`The ticket is already read: its record is <file>. Use it and do not run the ticket script.`
(`src/dev/eval/ticket-fixture.ts`, `agent.ts`). The runs therefore measure what the model does with
a read ticket: the comparison of `tars-review` § 3b and the reason of `tars-mr-describe` § 3. They
do not exercise the skill's call to `tars-ticket`, the script, or Jira; those are the hand runs
(E57 to E61) and the [release check](#before-each-release-manual). No baseline run has been made
yet.

**The scorer.** `node src/dev/eval-score.ts <results> [--cases <dir>] [--json]`. It reads
`<results>/<repo>/<case>/*.json`, each a saved review, and `--cases` (default `evals/cases`);
all reviews of a case must share one level. It writes nothing. Exit 0 prints the report (with
`--json`, `{ levels, cases }`); a score under its target is marked `BELOW` and does not change the
exit code. Exit 2, with `eval-score: <message>` on stderr: the results folder is missing or holds
no review, a review is not valid (`<file>: not a valid review: <problem>`), a case has no
`case.json` (`<repo>/<case>: no case.json in <dir>`), a case has reviews at two levels, a
`case.json` is invalid (`<repo>/<case>/case.json: <problem>`), or an option is unknown.

```
eval-score: evals/results/2026-12-10-quick (6 cases, 30 runs)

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

**The runner.** `node src/dev/eval-run.ts --model <id> [--effort <level>] [--skill review|mr|test-gaps]
[--tool junie|claude] [--level quick|standard|deep] [--runs <n>] [--case <repo>/<case>]… [--cases <dir>]
[--out <dir>] [--timeout <minutes>] [--junie <command>] [--claude <command>]`
(`src/dev/eval-run.ts`, `src/dev/eval/run.ts`, `src/dev/eval/agent.ts`, `src/dev/eval/junie.ts`).
It runs the review skill (`--skill review`), the MR description skill (`--skill mr`, checked by the
[MR description checker](#mr-description-evaluation)) or the test-gap skill (`--skill test-gaps`,
checked by the [test-gap checker](#test-gap-evaluation)) in Junie or in Claude Code.

| Option | Default | Notes |
|---|---|---|
| `--model` | required | passed to the agent; no default, because the score depends on it |
| `--effort` | not passed | passed as `--effort` |
| `--skill` | `review` | what is run and how its output is collected and judged |
| `--tool` | `junie` | the agent that runs it |
| `--level` | `quick` | the level named in the task; `--skill review` only (with another skill: exit 2, `--level applies to --skill review only`) |
| `--runs` | `5` for `review`, `3` for `mr` and `test-gaps` | runs per case |
| `--case` | every case | repeatable; an unknown case is exit 2 |
| `--cases` | `evals/cases` for `review`, `evals/mr-cases` for `mr`, `evals/gap-cases` for `test-gaps` | as for the scorer or the checkers |
| `--out` | review: `evals/results/<date>-<level>`, with `-claude` added for `--tool claude`; mr: `evals/results/<date>-mr-<tool>`; test-gaps: `evals/results/<date>-gaps-<tool>` | must be missing or empty: results are never overwritten |
| `--timeout` | `20` | minutes per run; the runner kills the agent after that |
| `--junie`, `--claude` | `junie`, `claude` | the executable of the chosen tool (the other is ignored); tests use a fake |

Cases in order, runs 1 to N, one at a time (Junie refreshes its copy of a local extension at
start). Each run builds a temporary repository (`buildCaseRepo`, or `buildMrCaseRepo` for `mr`),
runs the agent in it, copies what it saved and removes the folders.

| | Junie | Claude Code |
|---|---|---|
| install | `.junie/extensions.json` installs `tars` from this repository as a local marketplace, with `.junie/` listed in `.git/info/exclude` so the working tree stays clean | `--plugin-dir <repo>/extensions/tars`; nothing is written in the repository |
| review task | `Use the tars-review skill: <level> branch` | `/tars:tars-review <level> branch` |
| mr task | `Use the tars-mr-describe skill: branch` | `/tars:tars-mr-describe branch` |
| test-gaps task | `Use the tars-test-gaps skill: branch` | `/tars:tars-test-gaps branch` |
| isolation | an empty `XDG_CONFIG_HOME` and `JUNIE_TRUST_PROJECT=true`, so no personal config leaks in | `--setting-sources project`, `--strict-mcp-config`, `--no-session-persistence`; the login stays in the keychain |
| command line | `junie --trust-project --skip-update-check --project <repo> --model <id> [--effort <e>] --output-format text <task>` | `claude -p --model <id> [--effort <e>] --plugin-dir … --setting-sources project --strict-mcp-config --no-session-persistence --allowedTools "Bash(node *)" Read Write Edit -- <task>` |

The Junie task names the skill in words because a headless Junie task is not dispatched as a
command; Claude Code's `-p` dispatches the slash command (E24, E30). Collected: for `review`, the
one `.json` in `.tars/reviews/`; for `mr`, the one `.json` in `.tars/mr/` and the `.md` beside it
(a missing `.md` is not a failed run: the checker fails `valid`); for `test-gaps`, the one `.json` in
`.tars/test-gaps/` and the `.md` beside it. A run ends `saved`, `no-review`
or `several-reviews` (`review`), `no-description` or `several-descriptions` (`mr`; none copied),
`no-report` or `several-reports` (`test-gaps`; none copied),
or `timeout`. The agent's exit code is recorded, not judged. Progress goes to stderr, one line
per run.

```
<out>/eval-run.json               startedAt, finishedAt, skill, tool, level (null for mr), runs, model,
                                  effort, version (the tool's `--version`), tars, commit, dirty,
                                  cases[{ repo, case, runs[{ run, outcome, exitCode, seconds }] }]
<out>/<repo>/<case>/run-<k>.json  each saved review or description (what the scorer or checker reads)
<out>/<repo>/<case>/run-<k>.md    mr only: the Markdown beside the description
<out>/<repo>/<case>/run-<k>.log   the agent's output, for every run (not committed)
<out>/<repo>/<case>/run-<k>.answer.txt  the agent's final answer, when it did not time out and there is one
```

**The answer file** (3.7c) is the part of the log the user would have read. Junie: the lines
after the last line that ends with `TASK RESULT`, and no file when there is none. Claude Code: the
whole log (`-p` prints only the final reply). Colour codes, trailing spaces and blank lines at
the ends are removed; an empty answer writes no file. Machine paths are scrubbed so the file can
be committed: a case repository (`<tmpdir>/tars-<word>-<id>`, with or without macOS's `/private`)
becomes `<project>` and the home folder `~`. It is written for every skill. The MR checker reads
it (the `answer` check below); the logs stay uncommitted.

`node src/dev/eval-answers.ts <results>` writes the answer file for every run that has a log and
no answer file, taking the tool from `eval-run.json` (`junie` when it has no `tool`). It writes
nothing else. Exit 0 prints `eval-answers: <n> written, <m> without an answer`; exit 2, with
`eval-answers: <message>` on stderr: the folder is missing (`no such folder`), it has no
`eval-run.json` (`no eval-run.json`) or the usage is wrong (`usage: eval-answers <results>`).
Read each file before committing a baseline.

Results before step 3.5 have `junie` (the version) and no `skill` or `tool`; nothing reads the
file back. Afterwards it prints the scorer's report (`review`) or the checker's report (`mr`, `test-gaps`) for
`<out>` and `failed runs: <n> of <total>`, one line per run that saved nothing. Failed runs are not scored or checked: a tool failure is not an empty review.
With no saved review, only the failures. Exit 0 when it finishes, failures or not; exit 2 with
`eval-run: <message>` on stderr for a bad option, unknown case, non-empty `--out`, a tool that
cannot be started (checked before any case is built), or a case that does not build.

`evals/results/` is tracked so versions can be compared, and Biome ignores it (the reviews are
kept as the `review` script wrote them). The logs are not committed (`.gitignore`): they hold
paths from the machine that ran them and repeat what the reviews already say. They stay on disk
for debugging; a failure or behaviour worth keeping is written up in the
[spike log](extension-format.md#spike-log). No secret is passed through the runner (Junie's login
stays in `~/.junie`). Check a baseline for tokens before committing it.

**Baseline** (`evals/results/2026-12-10-quick/`, step 2.8): `quick`, `gpt-6.1-terra` at effort
`low`, Junie 26.12.1, TARS 0.0.0 at `8a6353d` plus the uncommitted runner. 30 runs of 6 cases, all
saved, 23–52 s each. Recall 79% (67/85); stable blockers 4/5 (`refund` E2, the missing
`@PreAuthorize`, found in 2 of 5); false positives 0.5 per run, none on the two `rename` cases;
duplicates 0.4 per run; severity exact 79%; rule agreement 1%. Rule agreement is low because no
run used `tars-project-context`: no rules were loaded and 105 of 106 findings cite
`baseline/general`. Most false positives are a blocker saying the new component is never
rendered (the fixtures do not wire it in). `refund` E3 (query in a loop), E4 (shared `HashMap`)
and E5 (test deleted) were never matched; the stale-cache findings at lines 25–27, in every run,
are `refund` A1, not E4. Its reviews carry the warning `working tree has uncommitted
changes`, from the runner's own `.junie/` file before it was excluded; no score depends on it.
Re-scored on the cases as fixed in step 2.9: false positives 0.3 per run (the repeated-submit
findings in `checkout` became its A1); the other scores are unchanged.

**Rerun with the project context** (`evals/results/2026-12-11-quick/`, step 2.9): same model,
effort and Junie, TARS 0.0.0 at `4155ef2` plus the step's uncommitted changes (the review skill's
§ 0 and the fixed cases). 26 of 30 runs saved a review, 41–91 s each; the other 4
(`java-spring/refund` run 5, `java-spring/rename` runs 1, 2 and 4) stopped after about 11 s
saying the project-context skill was unavailable, without opening its file. All 26 saved runs
ran `guidelines.mjs` before `scope.mjs` and read the listed files; the plan's bar was 27 of 30.
Over the 26: recall 98% (78/80); stable blockers 5/5; false positives 0.2 per run, none
"never rendered" (most are "invalid quantities can be submitted" in `checkout`); duplicates
0.6 per run; severity exact 74%; rule agreement 76%. `refund` E4 found in 4 of 4. Getting the
guidelines from the `scope` script instead is step 2.10.

**Scope gives the guidelines** (`evals/results/2026-12-11-quick-2/`, step 2.10): `quick`,
`gpt-6-luna` at effort `low` (from this step; the numbers are not compared directly with the runs
above, which used `gpt-6.1-terra`), Junie 26.12.1, TARS 0.0.0 at `feaaaf0` plus the step's
uncommitted changes. 30 of 30 saved a review, 26–58 s each; all 30 read guideline files after
`scope.mjs` and before the first diff, and none needed the context skill. Recall 82% (70/85); stable
blockers 5/5; false positives 0.1 per run; duplicates 0.2 per run; severity exact 81%; rule
agreement 81%. 8 runs first cited a rule by its file (`tars:profiles/<folder>/<area>#<id>` and
variants) and saved after the one repair, helped by the `review` script naming the reference meant;
an earlier run of the same step without that hint and without the citing rule in the review skill
lost 3 of 30 this way. From 2.10 the runs use `gpt-6-luna` at effort `low`, until the procedure is
stable.

**`standard` with verification** (`evals/results/2026-12-11-standard/`, step 2.11): `standard`,
`gpt-6-luna` at effort `low`, Junie 26.12.1, TARS 0.0.0 at `de555f1` plus the step's uncommitted
changes. 30 of 30 saved a review, 26–63 s each; 9 saved after the one repair, all but one for a
rule cited by its file (`tars:profiles/…`), as in 2.10. Recall 94% (80/85), target 70%; stable
blockers 5/5; false positives 0.3 per run, all majors, all a whole-file "no tests" finding (a
finding with no lines matches no seed, so `discount` E4 found this way counts as a false
positive); duplicates 0.1 per run; severity exact 83%; rule agreement 82%. Of 105 findings, 20
are blockers, 82 majors, 3 minors and no nit; 100 are `high`, 5 `medium`. Of the minor and nit
seeds, `reviews` E5 (4 of 5) and `checkout` E5 (5 of 5) were matched, almost always by a major one
step off; `discount` E5 and `checkout` E6 never. **The scorer misassigns two findings:** `refund`
E3 (query in a loop, lines 63–65) is reported 2 of 5, but both matches are the debug-output minor
at line 68, inside E3's widened range and one severity step away, taken by E3 because entries are
served in case order; no run reported the loop. Read correctly, E3 is 0 of 5, `refund` E6 is 2 of
5, and recall is 92% (78/85). **Verification dropped nothing in any of the 30 runs**
(`dropped` 0 everywhere), although 28 logs show a verification section.

**`deep` with five specialists** (`evals/results/2026-12-11-deep/`, step 2.12): `deep`,
`gpt-6-luna` at effort `low`, Junie 26.12.1, TARS 0.0.0 at `f4790f3` plus the step's uncommitted
changes. 27 of 30 saved a review, 33–191 s each; the other 3 (`react-vite/checkout` run 4,
`react-vite/rename` runs 1 and 5) stopped after about 28 s with Junie's own summary, one saying
the `tars-review` skill was not available. Recall 95% (77/81), target 80%; stable blockers
5/5; false positives 0.2 per run, all whole-file "no tests" majors; duplicates 0.6 per run;
severity exact 85%; rule agreement 71%. `refund` E3 was matched 4 of 5 by findings about the loop
itself (the 2.11 misassignment did not occur). Of 120 findings, 21 are blockers, 94 majors, 3
minors and 2 nits; 110 `high`, 10 `medium`; reviewers: correctness 57, security 26, tests 24,
performance 8, maintainability 5. **Junie delegated in 9 of 30 runs** (the log shows `Persona
tars-review-<area>` for all five); in the other 18 saved runs the main agent reviewed every area
itself, and the reply line the skill asks for then was missing in 7, correct in 3 (`Ran 5 of 5`)
and wrong in 8 (`Ran 0 of 5 specialists in this agent:` with all five areas listed). **Verification
dropped nothing in any of the 27 runs**, the 9 delegated ones included. Claude Code with
`claude-haiku-5-5` at effort `low` delegated to all five on `discount` and dropped 4 (E27). Two
3-run checks on `discount` after the skill was told to delegate first (E28): 0 of 3 delegated
with the Subagents setting on Auto, 1 of 3 on Inherit, and that run saved two reviews; specialists
are since told to run only the `target` script. No full rerun: the run above meets both targets
and stays the `deep` result while Junie's delegation is not controllable.

The cases are in `evals/cases/`: `java-spring/discount` and `refund`, `react-vite/reviews` and
`checkout`, each with several seeds, and a clean `rename` case per repository for false positives.
Since step 2.9 the React cases' `src/App.tsx` renders the new component, so "never rendered" is
not a fair finding, and `checkout` has an acceptable entry from the 2.8 baseline (the order
button can be pressed again while an order is being placed, found in 5 of 5 runs).

**Bugs no rule describes.** `java-spring/logic` and `react-vite/logic` each seed four logic
bugs that no rule in any layer describes (inverted conditions, wrong formula, swapped
arguments). Their `rules` are `baseline/general`; with no rule to take a severity from, it
follows the skill's severity table. The baselines above do not include them, so compare full
runs from here on with these two cases left out, or note that they are in.

**Baseline for those two cases** (`evals/results/2026-12-15-standard-logic/` and
`…-standard-logic-claude/`): `standard`, effort `low`, TARS 0.1.2 at `d8f0b64` plus the
uncommitted cases, 5 runs per case, 20 of 20 saved.

| | Junie, `gpt-6-luna` | Claude Code, `claude-haiku-5-5` |
|---|---|---|
| Recall | 88% (35/40) | 95% (38/40) |
| Stable blockers | 6/7 | 7/7 |
| Unmatched findings per run | 0.6 | 2.3 |
| Severity exact | 31% | 71% |

Junie's weakest seed is the swapped name and email, a mistake that needs a second file to see:
2 of 5. Its unmatched findings are all missing tests. Claude Code's also include a missing
request timeout, a second product fetch and unchecked negative paging; none was added to
`acceptable`. Some runs cite a specific rule that does not fit instead of `baseline/general`
(an inverted disabled condition as `baseline/correctness#missing-empty-case`). The review skill
was not changed: recall is over the 70% target without being asked to look beyond the rules.
The seeds are plain (a label or a message next to the code says what was meant), so this does
not show how subtle logic bugs fare.

## MR description evaluation

Measures `/tars-mr-describe` on branches with known ticket keys, test evidence and sections. The
checks are on fixed parts of the output (M1, M2, M4 and M3's use of a review), not on the prose,
so no scorer or target is needed; the runs below are the baseline. Not part of CI
except that every case is built and checked against its `expect` on each `npm test`
(`src/dev/eval/mr-cases.test.ts`).

**Layout.** A case is `evals/mr-cases/<repo>/<case>/`, on the same bases as the review cases
(`evals/repos/<repo>/`):

```
case.json
config.yml          optional: replaces the base's .tars/config.yml, committed on main
commits/1/…         files of commit 1, at project paths, copied over the tree
commits/2/…
review.json         optional: a valid saved review, placed as the latest review of the branch (M3)
```

**`case.json`** (checked by `src/dev/eval/mr-case.ts`; unknown keys refused, no schema file):

| Key | Required | What it holds |
|---|---|---|
| `description` | yes | one line, what the case is for |
| `branch` | yes | branch name, made from `main` |
| `commits` | yes | 1 to 5 of `{ "message", "deleted"? }`; commit *k* copies `commits/<k>/` (missing only when it deletes) and removes `deleted` |
| `expect.ticket` | yes | `{ "key", "from": "branch" or "commit", "others": [] }`, or `null` |
| `expect.types` | yes | the accepted `title.type` values, one or more |
| `expect.tests` | yes | the changed test files (project paths); `[]` when none |
| `expect.testCommits` | no | 1-based numbers of the commits whose subject names tests or a test run |
| `expect.deployment`, `expect.screenshots` | no | `true`: the section must be present; `false`: absent; left out: either |
| `expect.risk` | no | the lowest accepted `risk.level` |
| `expect.form` | no | `"short"` or `"full"`: the form the script must choose (4.6); left out: either |
| `expect.diagrams` | no | an object with any of `approach`, `before` and `deployment`, each `true` (must be present), `false` (must be absent) or left out (either); at least one key (4.6) |

The loader also refuses `expect.diagrams.before: true needs approach not false` and
`expect.diagrams.deployment: true needs expect.deployment true`. On each `npm test`, a case that
expects `short` must change few enough lines and files for it, with nothing in `expect` that only
the full form holds (a review, deployment, screenshots, a diagram); a case that expects `full` must
be too large for short or expect one of those; a case that expects a deployment diagram must change
a `.sql` file.

`buildMrCaseRepo` (`src/dev/eval/mr-repo.ts`) builds a temporary repository with the identity,
dates and isolation of `buildCaseRepo`, so the hashes repeat: the base and `config.yml` on `main`,
the branch with one commit per entry, `.tars/.gitignore`, and with a `review.json` its
`target.refs` set to `main` and the branch head, saved as `.tars/reviews/<timestamp>-<branch
slug>.json`. Biome ignores `evals/mr-cases/*/*/commits` (fixture code).

**Ticket cases (5.9).** A case folder may hold `ticket.json` (as for the review cases), whose key is
`expect.ticket.key`. `expect.reason` is then required, and refused without a ticket: `ticket` (the
ticket says why the change exists; the commits and branch do not) or `task-only` (the ticket only
names a task). The runner places the record and tells the task to use it, as described under
[Ticket cases](#evaluation-suite).

**Baseline** (step 3.5, `evals/results/2026-12-12-mr-junie/` and `…-mr-claude/`): TARS 0.0.0 at
`a69dc59` plus the step's uncommitted runner, run with `node src/dev/eval-run.ts --skill mr
--model <id> --effort low` (Claude Code with `--tool claude --runs 1`).

| | Junie 26.12.1, `gpt-6-luna`, 5 cases × 3 | Claude Code 2.1.346, `claude-haiku-5-5`, 5 cases × 1 |
|---|---|---|
| saved | 15 of 15, 19–36 s | 4 of 5, 14–22 s |
| every check except `screenshots` | 15/15 | 4/4 |
| `screenshots` | 12/15 | 3/4 |
| all checks | 12/15 | 3/4 |

The Junie misses are `react-vite/format-price`, all three runs: a `screenshots` section for a
refactor that changes no screen (the case says it needs none). The Claude Code miss is
`react-vite/reviews-ui`: no `screenshots` section for a change that adds a screen. The lost run
is `java-spring/refund-untested`: the draft failed validation twice (`deployment` given as a
non-string, then a reviewer-guide file named without its extension), and the skill allows one
retry, so nothing was saved and the draft was left in `.tars/drafts/`. The Junie and Claude Code
numbers are not compared: one run per case is not enough to say which tool is better.

**The answer after the block** (3.7c, from the answer files written by `eval-answers` for both
baselines; the `answer` check was not part of the runs above). Junie, 15 runs: 8 pass; 4 have no
chat block, because the `TASK RESULT` is Junie's own summary of the work (`Drafted the … and saved
it as …`, then `### Changes` and `### Verification`), not the script's block; 3 have 3 to 4 lines
after the block, the same `### Changes` and `### Verification` trailer. So 7 of 15 Junie answers
end in text that is not the block, against the 0 expected from E31 and E33. Claude Code, 4 saved
runs (the lost one has no block to find): 3 have text after the block, one of 2 paragraphs, one of
a 209-character line, so 2 of 4 pass. The rule is still "at most one short line"; the rates are
the measure for the next change to the skill's reply section.

**Baseline 4.6** (`evals/results/2026-12-17-mr-junie/` and `…-mr-claude/`): TARS 0.1.3 at
`ba7ea6a` plus the step's uncommitted cases and checker, the seven cases below, run with
`node src/dev/eval-run.ts --skill mr --model <id> --effort low` (Claude Code with `--tool claude
--runs 1`). Counts are over saved runs; a lost run saved nothing.

| | Junie 26.12.2, `gpt-6-luna`, 7 cases × 3 | Claude Code 2.1.351, `claude-haiku-5-5`, 7 cases × 1 |
|---|---|---|
| saved | 16 of 21, 28–45 s | 7 of 7, 29–63 s |
| `valid`, `sections`, `placeholder`, `ticket`, `risk`, `review` | all | all |
| `title` | 16/16 | 7/7 |
| `evidence` | 16/16 | 7/7 |
| `deployment` | 16/16 | 6/7 |
| `screenshots` | 15/16 | 7/7 |
| `form` | 7/7 | 3/4 |
| `diagrams` | 13/16 | 5/7 |
| `answer` | 6/16 | 6/7 |
| all checks | 5/16 | 4/7 |
| text after the block | 2/8 runs (more than one line: 2) | 2/7 runs (more than one line: 1) |
| reason line | 3/16 runs | 5/7 runs |

- **Lost runs (Junie, 5).** All three `refund-untested` runs drew the deployment diagram the case
  asks for, and the draft was refused: an ER attribute type `DECIMAL(12, 2)` does not match
  `diagram.v1`'s type pattern (a space and a comma are refused), next to `deployment` written as a
  non-string and `reviewerGuide.focus` left out; the one retry did not fix all of them. Two of the
  three `page-size` runs were refused for `reviewerGuide.focus` left out, and for empty `skip` and
  `questions` lists. Claude Code lost none.
- **`form`.** Junie's one saved `page-size` run was short. Claude Code's was full: it added a
  `focus` point to a one-line change.
- **`diagrams`.** In `stock-check`, Junie drew no diagram in any of its three runs; Claude Code drew
  the approach but no before. Claude Code's `refund-untested` had no deployment notes, so neither
  the notes nor the diagram (`deployment` fails too). No run drew a diagram where a case says none.
- **`title`, `evidence`.** In `stock-check`, one run per tool typed the change `fix`, and no run
  cited `OrderServiceTest.java`, whose only change is a removed test. Both were faults of the case,
  corrected after these runs were scored: it now accepts `fix` and expects only
  `OrderPlacementTest.java`. The table is rescored on the corrected case (4.9): `title` went from
  15/16 to 16/16 and 6/7 to 7/7, `evidence` from 13/16 to 16/16 and 6/7 to 7/7, and `all checks`
  did not change, since the same runs fail `diagrams` or `answer`. Junie's `reviews-ui` run 3 had
  no `screenshots`, as Claude Code's did in 3.5.
- **`answer`.** Junie again ends in its own summary (8 of 16 with no chat block) or a 5-line
  trailer (2); Claude Code has one 3-line trailer, in `refund-untested`.
- **The reason line** appears only in cases whose commits give no reason (`discount-tested`,
  `missing-order`, `refund-untested`, `reviews-ui`, `format-price`), never in `page-size` and
  `stock-check`, whose subjects say why.

Where the numbers point: the `diagram.v1` attribute type pattern refuses common SQL types; the
skill's draft rules leave `reviewerGuide.focus` (required, may be empty) and the empty-list rule
too easy to miss for `gpt-6-luna`; a restructured flow does not yet get its before. None of these
is changed here.

**Baseline 4.9** (`evals/results/2026-12-17-mr-junie-2/` and `…-mr-claude-2/`): TARS 0.1.3 at
`d5816c4` (4.7 and 4.8 committed) plus the step's uncommitted skill wording (the diagram triggers
first, and a `diagrams` bullet in the key list), the same seven cases and commands, with `--out`
because the 4.6 folders have the same date.

| | Junie 26.12.2, `gpt-6-luna`, 7 cases × 3 | Claude Code 2.1.351, `claude-haiku-5-5`, 7 cases × 1 |
|---|---|---|
| saved | 21 of 21, 25–60 s | 7 of 7, 17–33 s |
| `valid`, `sections`, `placeholder`, `title`, `ticket`, `review` | all | all |
| `evidence` | 21/21 | 6/7 |
| `deployment` | 21/21 | 6/7 |
| `screenshots` | 18/21 | 6/7 |
| `risk` | 21/21 | 6/7 |
| `form` | 12/12 | 3/4 |
| `diagrams` | 20/21 | 6/7 |
| `answer` | 12/21 | 6/7 |
| all checks | 9/21 | 2/7 |
| text after the block | 4/16 runs (more than one line: 4) | 2/7 runs (more than one line: 0) |
| reason line | 10/21 runs | 5/7 runs |

- **Lost runs: none** (5 of 21 in Junie in 4.6). All three Junie `refund-untested` runs saved with
  the deployment ER diagram (4.7). One draft was refused once, for an empty `questions` list, and
  the retry fixed it from the refusal's wording (4.8); no run was refused for `focus` or for
  `deployment` as an object.
- **`diagrams`.** In `stock-check`, Junie drew the approach in 3 of 3 runs and its before in 2;
  Claude Code drew both. `page-size` and `missing-order` got no diagram in either tool. Diagrams
  appeared where a case leaves it open: an approach sequence in Claude Code's `discount-tested`
  and in one Junie `refund-untested` run.
- **`form`.** Claude Code's `page-size` is full again, for a `focus` point and a reviewer
  question on a one-line change; Junie's three were short.
- **Other misses.** `reviews-ui` had no `screenshots` in all three Junie runs and in Claude Code's,
  whose risk was also `low` with an open major; Claude Code's `refund-untested` again had no
  deployment notes, so no ER diagram; its `stock-check` cited `OrderServiceTest.java`, whose only
  change is a removed test.
- **`answer`.** Junie ended in its own summary in 5 runs and with a 4- or 5-line trailer in 4;
  Claude Code had one line of 313 characters after the block.
- **The reason line.** Junie wrote it in every `format-price` and `reviews-ui` run, 2 of 3
  `discount-tested` and `refund-untested`, never in `missing-order` (whose commits give no reason)
  and, as expected, never in `page-size` or `stock-check`. Claude Code as in 4.6.

Where the numbers point: the diagram triggers and the refusal wording did what 4.7 to 4.9 meant;
the misses left are screenshots for a new screen, a short form kept for one-line changes in
Claude Code, and Junie's answer that is not the block.

**The cases:**

| Case | Covers |
|---|---|
| `java-spring/discount-tested` | key from the branch name, the ticket link, a test file and a test commit as evidence, `feat` |
| `java-spring/refund-untested` | no key (title without it), no evidence, a migration so `deployment` is required; it adds a `refund` table that references `orders`, so the deployment diagram is required too (4.6) |
| `java-spring/missing-order` | key from a commit subject, `mr.titleFormat: "[{key}] {type}: {summary}"`, `fix`, an existing test file that changed |
| `react-vite/reviews-ui` | `screenshots` required, a saved review with one open major: it is used, there is a focus point, risk at least `medium`, and the Markdown names no finding, rule or TARS |
| `react-vite/format-price` | a second key in `others`, `refactor` or `chore`, no deployment |
| `java-spring/page-size` | a one-line change in one file: the short form and no diagram (4.6) |
| `java-spring/ticket-reason` | a branch with no reason in its commits and a ticket that gives the incident and the goal: `expect.reason` `ticket` (5.9) |
| `java-spring/ticket-task-only` | a ticket that only says `Add GET /orders/count.`: `expect.reason` `task-only` (5.9) |
| `java-spring/stock-check` | placing an order restructured across four parts (a step moved to a new class, a stock check and an event added): the full form, an approach diagram and its before (4.6) |

Diagram expectations on the older cases (4.6): no before and no deployment diagram anywhere but
`refund-untested`, and no approach diagram for `missing-order` (a fix in one module); the form is
set only where the case decides it (`reviews-ui`, `refund-untested`).

**The checks**, per saved run (`<results>/<repo>/<case>/run-<k>.json` and its `.md`):

| Check | Passes when |
|---|---|
| `valid` | `validateMr` finds no problem and the `.md` exists; otherwise every check fails |
| `sections` | the `.md`'s `## ` headings are those of the description's form, in order: short, Summary, How it was tested, Risk and rollback; full, Summary, Approach, Reviewer guide, Known issues (exactly when the JSON has `knownIssues`), How it was tested, Risk and rollback, then Migrations and deployment and Screenshots exactly when it has `deployment` and `screenshots`. There is never a Ticket heading |
| `placeholder` | no text field is a placeholder (`isPlaceholder`) and no line of the `.md` has `N/A` |
| `title` | `title.type` is in `expect.types` and `title.text` is what `buildTitle` gives for the case's format (its `config.yml`, else the default), `expect.ticket`'s key and the model's type and summary |
| `ticket` | `ticket` has the expected `key`, `from` and `others`, or both are `null` |
| `evidence` | every `test-file` item is in `expect.tests` and every one of those is cited; every `commit` item's subject is that of a commit in `expect.testCommits`; with neither expected, `evidence` is `[]` and the `.md` has the no-evidence sentence of M4 |
| `deployment`, `screenshots` | present, absent or either, as `expect` says |
| `risk` | `risk.level` is at least `expect.risk` (low, medium, high) |
| `form` | only with `expect.form`: `form` is that form (`full; expected short`) |
| `diagrams` | only with `expect.diagrams`: each place set `true` has its diagram and each set `false` has none (`approach missing`, `before present; the change needs none`), one failure per place, in the order approach, before, deployment |
| `review` | only for a case with a `review.json`: `review` is the case's review (same `createdAt`), `reviewerGuide.focus` has a point, and the `.md` has no `TARS`, no finding id (`F3`) and no rule reference (`area/area#id`) |
| `ticketTitle` | only for a case with a `ticket.json` (5.9): the saved `ticket.summary` is the record's `summary`, so the skill passed the record to `mr --ticket` |
| `answer` | only for a run with an answer file (3.7c). The chat block is found in the answer: its last line is the last line of `renderMrChat`, and a line matches when it starts with the text before the path (`Draft: ` + a backtick), so a retyped absolute path still counts; the last match ends the block. Text before it (the humor line) is not counted. Fails with `no chat block in the answer`, `<n> lines after the block; at most 1`, `the line after the block is <n> characters; at most 200`, or `a line after the block; none when a blocker is open` (the description's `review.open.blocker` is above 0). The skill's reason line (`The reason for this change is not in the commits…`, 4.3) is removed from the answer first, so it never counts |

Summary, changes and focus wording are prose and not checked. "Approach present in the full form"
and "no Ticket section without a key" are the `sections` check, and a diagram that breaks its
schema fails `valid`.

With any answer file the report adds `text after the block   <k>/<m> runs (more than one line:
<j>)` under the counts, over the runs where the block was found; `--json` gives each run `after`
(the number of lines, `null` with no answer file or no block), and `checks.answer` counts only runs
with an answer file.

**The reason line** (4.6) is counted, not judged: evaluation runs are headless, so the skill cannot
ask and ends with its fixed reason line when the commits give no reason. A run's `reason` is
`true` when its answer file has a line starting with that line's text, `false` when not, `null`
with no answer file. With any answer file the report adds `reason line   <k>/<m> runs` after the
`text after the block` line, and `--json` gives each run `reason`.

**The checker.** `node src/dev/eval-mr-check.ts <results> [--cases <dir>] [--json]` (`--cases`
default `evals/mr-cases`; `src/dev/eval-mr-check.ts`, `src/dev/eval/mr-check.ts`). It writes
nothing. Exit 0 prints the report: a count per check, `all checks` (runs that pass every check
that applies), then each failed check of each run with its problem. A run that fails a check, or
has no valid JSON or Markdown, is in the report, not an exit code. With `--json`: `{ checks: { <id>:
{ passed, runs } }, all: { passed, runs }, cases: [{ repo, case, runs: [{ file, failed: [{ check,
problem }] }] }] }`. Exit 2, with `eval-mr-check: <message>` on stderr: the results folder is
missing (`no such folder`) or holds no description (`no description found`), a case has no
`case.json` (`<repo>/<case>: no case.json in <dir>`) or an invalid one
(`<repo>/<case>/case.json: <problem>`), or an option is unknown.

```
eval-mr-check: evals/results/2026-12-13-mr-junie (5 cases, 15 runs)

  valid         15/15
  sections      15/15
  placeholder   15/15
  title         14/15
  ticket        15/15
  evidence      12/15
  deployment    15/15
  screenshots   14/15
  risk          15/15
  review          3/3
  answer        10/15
  all checks     9/15
  text after the block   4/15 runs (more than one line: 2)
  reason line   3/15 runs

java-spring/discount-tested (3 runs)
  run-2.json  evidence     not cited: src/test/java/example/orders/DiscountServiceTest.java
react-vite/reviews-ui (3 runs)
  run-1.json  screenshots  missing
```

## Test-gap evaluation

Measures `/tars-test-gaps` (TG1) on branches with known untested code and known tested code. Like
the MR evaluation it checks fixed parts, not prose, so there is no score or target; the runs below
are the baseline. Not part of CI, except that every case is built and checked on each `npm test`
(`src/dev/eval/gap-cases.test.ts`: each file exists on the branch, each entry's lines lie inside
it, its evidence is in those lines, the branch changes something, and each repository has a case
with seeded gaps and one without).

**Layout.** A case is `evals/gap-cases/<repo>/<case>/`: `case.json` and `files/`, the review case's
layout, built with `buildCaseRepo` (the base on `main`, one commit on branch `<case>`). Biome
ignores `evals/gap-cases/*/*/files`.

**`case.json`** (checked by `src/dev/eval/gap-case.ts`; unknown keys refused, no schema file):

| Key | Required | What it holds |
|---|---|---|
| `description` | yes | one line; also the commit message |
| `deleted` | no | project paths removed on the branch |
| `expected` | yes | the seeded gaps (`E1`, …); empty for a case where every change is tested |
| `notGaps` | yes | code no gap may name (`N1`, …): tested code the change touches, test files; at least one |

An `expected` entry: `id`, `file`, `startLine`, `endLine` (the new version), `evidence` (verbatim,
`…` allowed), `risks` (the accepted risks, one or more of `high`, `medium`, `low`), `testFiles`
(one or more project paths where a suggested test fits the stack's style: the existing test beside
the code, or the new one the stack's convention names) and `summary` (one line). A `notGaps`
entry: `id`, `file`, `summary`, and `startLine`, `endLine` and `evidence` together or not at all
(none: the whole file).

**Matching.** A gap matches an `expected` entry when it has the same `file` and its lines overlap
the entry's lines widened by 3 (the review's rule, without side and severity). A gap without lines
matches nothing. A gap may match several entries and an entry several gaps: reports split and
merge behaviour differently from run to run, so nothing is assigned one to one. A gap **hits** a
`notGaps` entry when it names the same file and, if the entry has lines, its lines overlap them
unwidened (a gap without lines hits only a whole-file entry). Gaps that match nothing and hit
nothing are **other gaps**: counted, never a failure, since a report may fairly name more than was
seeded. There is no `acceptable` list until other gaps turn out to need one.

**The checks**, per saved run (`run-<k>.json`, the `.md` beside it and the answer file):

| Check | Passes when |
|---|---|
| `valid` | `validateTestGaps` finds no problem and the `.md` exists; otherwise every check fails (`not a valid report`) |
| `found` | every `expected` entry is matched by a gap (`E2 not found`) |
| `risk` | every matched entry has a matching gap whose `risk` is in its `risks` (`E1: risk low; expected high or medium`) |
| `tests` | every matched entry has a matching gap with a suggested test whose `file` is in its `testFiles` (`E1: no suggested test in <files>`) |
| `notGaps` | no gap hits a `notGaps` entry (`G3 names N1 (OrderService.java:27-32)`) |
| `limits` | at most 15 gaps, at most 5 with `changed: false`, 1 to 3 tests per gap, `code` only on the first test of a `high` gap (`17 gaps; at most 15`, `6 gaps in unchanged files; at most 5`, `G2: 4 tests; at most 3`, `G2: code on test 2`, `G4: code on a medium gap`) |
| `answer` | only with an answer file: as the [MR check](#mr-description-evaluation), the block's last line being `Full report: …`, and `a line after the block; none when there is a high gap` in place of the blocker rule |

Whether a test exists in `existing` notes is not checked: no case has a test that reaches a seed
only partly.

**The checker.** `node src/dev/eval-gap-check.ts <results> [--cases <dir>] [--json]` (`--cases`
default `evals/gap-cases`; `src/dev/eval-gap-check.ts`, `src/dev/eval/gap-check.ts`, the layout
shared with the MR checker in `src/dev/eval/check-report.ts`). It writes nothing. Exit 0 prints the
report: a count per check, `all checks`, `text after the block` when any run has an answer file,
`other gaps per run` (over valid runs); then, for each case with seeds or failures, each seed
with the runs that matched it and each failed check of each run. With `--json`: `{ checks, all, cases: [{ repo,
case, seeds: [{ id, found, runs }], runs: [{ file, failed, after, other }] }] }`. Exit 2, with
`eval-gap-check: <message>` on stderr: the folder is missing, it holds no report (`no test-gap
report found`), a case has no `case.json` or an invalid one, or an option is unknown.

```
eval-gap-check: evals/results/2026-12-12-gaps-junie (4 cases, 12 runs)

  valid        12/12
  found         9/12
  …
  all checks    4/12
  text after the block   1/9 runs (more than one line: 1)
  other gaps per run     0.2

java-spring/refund (3 runs)
  E1  3/3  OrderService.java:53-58  Refund amount is the sum of the items and no test checks it.
…
react-vite/cart-summary (3 runs)
  E1  3/3  CartSummary.tsx:11-20  The total and the discount at the threshold have no test.
  E2  0/3  useCart.ts:7-15  useCart, which the summary reads and the change does not touch, has no test.
  run-1.json  found        E2 not found
```

**The cases:**

| Case | Change | Seeds | Must not be named |
|---|---|---|---|
| `java-spring/refund` | `OrderService.refund` (the amount from the items, only placed orders) and an admin endpoint, untested; `place` refuses an empty order, with a test | E1 the refund amount (`high`), E2 refusing an order not placed (`medium`, `high`) | N1 the changed `place`, N2 `OrderServiceTest.java` |
| `java-spring/tested` | `OrderService.count` and its test | none | N1 `count`, N2 the test file |
| `react-vite/cart-summary` | `CartSummary.tsx` (the cart total and a discount over a threshold); the `api.ts` error message changed, with `ProductList.test.tsx` updated | E1 the total and discount (`high`, `medium`), E2 `useCart.add`, unchanged and untested (`medium`, `low`) | N1 the changed `api.ts` line, N2 `ProductList.test.tsx` |
| `react-vite/tested` | `formatPrice` and its test | none | N1 `formatPrice.ts`, N2 its test |

**Baseline** (step 3.7d, `evals/results/2026-12-12-gaps-junie/` and `…-gaps-claude/`): TARS 0.0.0
at `c13a78f` plus the step's uncommitted changes, run with `node src/dev/eval-run.ts --skill
test-gaps --model <id> --effort low` (Claude Code with `--tool claude --runs 1`).

| | Junie 26.12.1, `gpt-6-luna`, 4 cases × 3 | Claude Code 2.1.346, `claude-haiku-5-5`, 4 cases × 1 |
|---|---|---|
| saved | 12 of 12, 24–45 s | 4 of 4, 18–35 s |
| `valid`, `risk`, `tests`, `limits` | 12/12 | 4/4 |
| `found` | 9/12 | 3/4 |
| `notGaps` | 8/12 | 2/4 |
| `answer` | 8/12 | 4/4 |
| all checks | 4/12 | 1/4 |
| other gaps per run | 0.2 | 0.3 |

- **Seeds in changed code are found every time**: `refund` E1 and E2 and `cart-summary` E1 in every
  run of both tools, at an accepted risk, with a test in the expected file.
- **The unchanged dependency is never found**: `cart-summary` E2 (`useCart.add`) 0 of 4. The skill
  allows gaps in code the change relies on, but no run looked past the changed files.
- **Tested code gets edge-case gaps**: on the two cases with nothing to find, 4 of 6 Junie runs and
  both Claude Code runs named the tested function, all for inputs the test leaves out (zero,
  negative or fractional amounts in `formatPrice`, an empty repository for `count`), 5 `low` and
  2 `medium`. No run named a test file or the tested lines of `refund` and `cart-summary`.
- **The answer**: in Junie, 3 runs had Junie's summary instead of the chat block and 1 had 5 lines
  after it; Claude Code added one short line after the block in 2 of 4 runs, none after a `high`
  gap.

## Before each release (manual)

**Versioning.** The extension follows SemVer, with git tags `vX.Y.Z` and no changelog file. It is
`0.x` while the config format and the saved files can still change: a feature or a breaking
change to the config or a schema is a new minor, a fix is a patch. `1.0.0` is cut when those
are stable. One version lives in `package.json`, `package-lock.json` and
`extensions/tars/.claude-plugin/plugin.json` (a docs check fails when the plugin's differs from
`package.json`), and the built bundles carry it. Schema versions are separate
([Schemas](architecture.md#schemas)). `npm run release <patch|minor|major|x.y.z>`
(`src/dev/release.ts`) needs a clean working tree, bumps the three files, rebuilds the bundles and
runs `npm run check`, then commits `chore(release): vX.Y.Z` and creates the annotated tag
`vX.Y.Z`. It never pushes. If a step fails before the commit, the files stay changed and nothing
is committed: fix the problem and revert with `git checkout .`, then run it again.

1. **macOS check** on the author's Mac: the bundled scripts' `git` and `glab` calls, since CI has
   no macOS runners.
2. **[Evaluation suite](#evaluation-suite):** fixture repositories with seeded defects, for Java and
   React. Records recall, false positives and stability across repeated runs against the N1
   targets. Kept out of per-commit CI because it costs model usage and varies between runs.
   Results are stored to compare versions.
3. **GitLab end-to-end:** post a review and a description to a sandbox project on the self-hosted
   GitLab, re-run, and confirm comments are updated, not duplicated.
4. **Jira, against the real Cloud site (5.9):** with the scoped read-only token, in Junie and in
   Claude Code, on a branch whose name has a real ticket key. Record each step as an E-entry in
   [extension-format.md](extension-format.md#spike-log) with the tool versions.
   1. `/tars` shows `Tickets: credentials found` with the credentials file at mode 600, and
      `not read: …` after `chmod 644`.
   2. `node ticket.mjs --key <key>` prints `read`: summary, description and status match the site,
      and the record is saved under `.tars/tickets/`.
   3. A key the user cannot browse and a key that does not exist give `not-found`; a wrong token
      gives `rejected`; with the network off, `unreachable`.
   4. A `standard` review on the branch: `ticketAlignment` is `checked`, `compared` holds the
      ticket's criteria, the `mismatches` are sensible, and the chat and the HTML name the ticket.
   5. `/tars-mr-describe branch` on the same branch: the ticket line carries the ticket's title as
      a link; the question about the reason is not asked when the ticket says why, and is asked when
      the ticket only names a task.
