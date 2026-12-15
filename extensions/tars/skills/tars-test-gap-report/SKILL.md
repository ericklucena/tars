---
name: tars-test-gap-report
description: "Finds changed or risky code that no test reaches, ranks it by risk, suggests the tests to write in the project's own style, and saves a validated report under .tars/test-gaps/. Use for /tars-test-gaps."
argument-hint: "[worktree|branch|<range>] [against <base>] [what to look at first]"
---

# TARS test gaps

Run every script below with `--project` set to the absolute path of the user's project
folder; the script paths are relative to this skill's folder, and you do not change into that
folder. Write nothing except the draft in section 4, inside `.tars/drafts/`. For the tone of your
reply follow `../tars-voice/SKILL.md`, with `voice.humor` from the scope's `config`; if you cannot
read that file, keep the reply short and plain and go on. The draft and the saved report carry no
humor at all.

## 1. Read what the user typed

| Text | Meaning |
|---|---|
| `worktree`, `working tree`, `uncommitted`, `staged` | target option `--worktree` |
| `branch` | target option `--branch` |
| a range or one revision: `main..HEAD`, `a...b`, `HEAD~3..`, `abc1234` | `--range <text as typed>` |
| `against <ref>`, `base <ref>`, `vs <ref>` | `--base <ref>`, with `--branch` or no kind |
| a merge request number or link (`!482`, `…/merge_requests/482`) | stop: the whole reply is `TARS: test gaps for a merge request need GitLab, which is not available yet; use the branch instead: /tars-test-gaps branch` |
| anything else | **a focus**: code to look at first (a path, a class, a flow). It sets the order of your work; it does not narrow the target or the report |

With no kind, pass no kind option: the `scope` script picks the working tree when it has changes,
otherwise the branch.

## 2. Scope and test style

Run `node ../../scripts/scope.mjs --project <project> <target options>`. Exit 1 or 2: the whole
reply is `TARS: <first line of stderr>`. When `target.files` is empty, the whole reply is
`Nothing to check: <target> has no changes.`, with `<target>` the `target.label`, and you write
nothing.

From here on use the explicit options for `target.kind` in every call: `--worktree`, `--branch`
(plus `--base <ref>` if the user gave one) or `--range <revisions>` (the `label`). The
`test-gaps` script then resolves the same target the scope did. `chunks` is what you examine,
`notReviewed` is what was left out; the script adds it to the report itself.

Read the guideline files in `guidelines`, in the order given, but only these: every source of the
project layer, and every stack or baseline source whose id ends in `/tests.md`. A file you cannot
open is skipped. A source with `paths` applies only to files that match.

Then find how the project tests: open one or two existing test files nearest the changed code
(the same folder, a mirrored test folder, a neighbour named like a test). The tests you suggest
copy their framework, file placement, naming and assertion style. When the project has no test at
all, follow the `tests` rules you read and say in each test's `checks` which framework you assume.

## 3. Find the gaps

For each chunk, read its diff with
`node ../../scripts/target.mjs --project <project> <options> --diff -- <the chunk's files>`.
Take the focus first, if the user gave one.

For each changed behaviour (a branch, an error path, a calculation, a new public function), look
for a test that reaches it: tests changed in the target, tests next to the code, and a search for
the function or class name in test files. A behaviour that no test reaches, or that tests reach
without the changed branch, is a **gap**.

Also look at code outside the change that the changed code calls, or that calls it, when the
change makes it matter more and no test reaches it. At most 5 such gaps in all.

Not gaps: test files, generated code, documentation and configuration that no test can reach,
deleted code, behaviour that a test in the target already checks, and getters, setters or plain
data with no logic. A test that no longer builds or runs after the change is not a gap of its own:
say so in the `existing` note of each gap it should have covered.

Rank each gap by risk:

| Risk | Meaning |
|---|---|
| `high` | A failure here would be wrong behaviour on a normal path, lost or corrupted data, a security hole or money, and no test reaches it. |
| `medium` | A reachable edge case or error path with no test, or tests that reach the code but miss the changed branch. |
| `low` | Simple or contained code (mapping, logging, a guard nothing reaches yet), or code a test reaches only indirectly. |

Report at most 15 gaps. With more, keep the riskiest and say in the `headline` how many were left
out. A file you did not get to is listed under `notReviewed` with the reason `not-reached`.

For each gap suggest 1 to 3 tests. Each names the test file it goes in (an existing one when the
project has it), and its `checks` say the setup, the action and the expected result. Give a `code`
sketch only for the first test of each `high` gap, in the style you found in section 2.

## 4. Write the draft

Write `<project>/.tars/drafts/test-gaps.json`, creating the folders if they are missing and
replacing a draft left by an earlier run. It is the only file you write. The script numbers and
ranks the gaps, sets `changed`, and fills in the target, the counts and the rest; you do not write
them. No humor anywhere in it.

```json
{
  "headline": "Expired coupons have no test.",
  "gaps": [
    {
      "risk": "high",
      "title": "Expired coupons are still applied",
      "detail": "`apply` checks the coupon code but not its expiry date, so an expired coupon gives the full discount.",
      "location": { "file": "src/main/app/Discount", "startLine": 42, "endLine": 44 },
      "evidence": "return total.multiply(coupon.rate());",
      "existing": [{ "file": "src/test/app/DiscountTest", "note": "covers a valid coupon only" }],
      "tests": [
        {
          "name": "rejectsExpiredCoupon",
          "kind": "unit",
          "file": "src/test/app/DiscountTest",
          "checks": "A coupon that expired yesterday. `apply` returns the total unchanged.",
          "code": "void rejectsExpiredCoupon() { … }"
        }
      ]
    }
  ],
  "notReviewed": []
}
```

- `location.file` is any file of the project, changed or not, as it is in the new version of the
  code; the lines are inside it. Without lines the gap is about the whole file.
- `evidence` is the code the gap is about, copied from that file exactly; write `…` where you
  leave something out. Never retype it from memory.
- `existing` lists the tests you found that reach the code and what they miss; `[]` when none do.
- `kind` is `unit`, `integration` or `end-to-end`.
- `notReviewed` holds only `not-reached` entries, each with the file as `path` and a `detail`.
- No gaps: `"gaps": []` and a headline such as `Every changed behavior has a test.`

## 5. Save it

Run `node ../../scripts/test-gaps.mjs --project <project> --draft .tars/drafts/test-gaps.json <options>`
with the target options from section 2.

- **Exit 1:** the draft is refused and kept, with one `draft: <path>: <problem>` line per problem.
  Fix the draft in place by those lines and run it again, **once**. A gap whose problem you cannot
  fix, such as evidence that is not in the file, is removed. A second exit 1: the whole reply is
  `TARS could not save the test-gap report:`, the stderr lines unchanged, one per line, then
  `The draft is in .tars/drafts/test-gaps.json.`
- **Exit 2:** the whole reply is `TARS: <first line of stderr>`.

## 6. Reply

On exit 0 the script prints one JSON line. Its `chat` is your whole answer: copy it character for
character, as Markdown with the line breaks restored. It is the answer itself, not something to
summarise or describe. Do not retype, reword or reorder anything in it, and keep the paths
relative as they are. The warnings are already in it, so do not repeat them.

- Before it, only the humor warning line, when it applies. The humor level is
  `config.voice.humor` in the scope's output from section 2; do not open a config file for it,
  and do not explain what you decided about humor or the reply.
- After it, at most one short line under the voice rules, and nothing at all when the block has a
  `high` gap. Anything else you noticed about the code belongs in a gap's `detail` in the draft,
  not in the reply.
- The full report is the `.md` file the block names.
