---
name: tars-mr-describe
description: "Drafts a merge request description for a branch, commit range or working tree, to the TARS standard, and saves it under .tars/mr/. Use for /tars-mr-describe."
argument-hint: "[worktree|branch|<range>] [against <base>] [a note about the change]"
---

# TARS MR description

Run every script below with `--project` set to the absolute path of the user's project
folder; the script paths are relative to this skill's folder, and you do not change into that
folder. Write nothing except the draft in section 3, inside `.tars/drafts/`. Nothing is posted
to GitLab or anywhere else. For the tone of your reply follow `../tars-voice/SKILL.md`, with
`voice.humor` from the scope's `config`; if you cannot read that file, keep the reply short and
plain and go on. The draft and the saved description carry no humor at all.

## 1. Read what the user typed

| Text | Meaning |
|---|---|
| `worktree`, `working tree`, `uncommitted`, `staged` | target option `--worktree` |
| `branch` | target option `--branch` |
| a range or one revision: `main..HEAD`, `a...b`, `HEAD~3..`, `abc1234` | `--range <text as typed>` |
| `against <ref>`, `base <ref>`, `vs <ref>` | `--base <ref>`, with `--branch` |
| a merge request number or link (`!482`, `…/merge_requests/482`) | stop: the whole reply is `TARS: describing a merge request by number needs GitLab, which is not available yet; describe the branch instead: /tars-mr-describe branch` |
| anything else | **the author's note** about the change: context for section 3, not a target |

With no kind, use `--branch`: a merge request is a branch, and uncommitted work is not in it (the
target's warning says so).

## 2. Context

Run `node ../../scripts/scope.mjs --project <project> <target options>`. Exit 1 or 2: the whole
reply is `TARS: <first line of stderr>`. When `target.files` is empty, the whole reply is
`Nothing to describe: <target> has no changes.`, with `<target>` the `target.label`, and you
write nothing.

From here on use the explicit options for `target.kind` in every call: `--worktree`, `--branch`
(plus `--base <ref>` if the user gave one) or `--range <revisions>` (the `label`). The `mr`
script then resolves the same target the scope did.

Read:

- the diff of every chunk: `node ../../scripts/target.mjs --project <project> <options> --diff -- <the chunk's files>`.
  Files in `notReviewed` are not read, but may be named (a lock file that was updated);
- `target.commits`: the commit subjects, oldest first;
- `ticket`: the key and link, when there is one;
- when `review` is not `null`, the saved review it names (`review.file`, project-relative). It
  was made of exactly these commits;
- any other file you need to understand the change: the code around it, the tests next to it.
  Guidelines are not read here.

## 3. Write the draft

Write `<project>/.tars/drafts/mr.json`, creating the folders if they are missing and replacing a
draft left by an earlier run. It is the only file you write. The script fills in the title text
(with the ticket key), the full commit hashes, the ticket, the target and the rest; you do not
write them. No humor anywhere in it.

```json
{
  "title": { "type": "feat", "summary": "Add login form" },
  "summary": "Users could not sign in from the web client. This adds the login form and the lookup behind it.",
  "approach": "Before, a session could only start from the mobile app. Now the login form posts to the user service, which looks the user up by name and compares the password hash.\n\nAn unknown user and a wrong password take the same path, so the reply does not reveal which accounts exist; a separate \"user not found\" message was set aside for that reason.",
  "reviewerGuide": {
    "start": [{ "file": "src/users/service", "note": "the login flow, top to bottom" }],
    "skip": [{ "file": "src/users/routes", "note": "wiring only" }],
    "focus": ["An unknown user and a wrong password give the same reply."],
    "questions": ["Should a locked account get the same reply as a wrong password?"]
  },
  "knownIssues": ["Failed logins are not rate-limited yet."],
  "testing": {
    "evidence": [
      { "kind": "test-file", "file": "src/users/service.test", "note": "valid login, wrong password, unknown user" },
      { "kind": "commit", "sha": "a1b2c3d", "note": "added the tests above" }
    ]
  },
  "risk": { "level": "medium", "reason": "It touches the sign-in path every user takes.", "rollback": "Revert the merge; no data changes." }
}
```

`title.type` is one of `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `perf`. Every file is
a changed file of the target, as the scope lists it. A section that does not apply is **left
out**, never written as `N/A`, `none` or `TBD`: the script refuses those.

- **`title.summary`:** one line, imperative, at most 100 characters, without the ticket key.
- **`summary`:** why the change exists, from the commits, the branch name, the ticket key and the
  author's note. A reason that none of them gives is not invented: say what the change does.
- **`approach`:** one to three short paragraphs on how the change works: how it behaved before
  and how it behaves now, the key decision and why, and the alternative set aside when there was
  one.
- **`changes`:** optional, only when the change spans several areas the approach does not walk
  through. Grouped by area of the code, 1 to 10 groups, each item a change a reviewer would
  notice, not a list of files.
- **`reviewerGuide.start`:** one to five changed files, in the order to read them, and why.
  **`skip`:** up to ten changed files a reviewer can skip (built bundles, generated files,
  wiring), each with why; never a `start` file. **`focus`:** up to five one-line points on what
  deserves attention. **`questions`:** up to three one-line decisions the author would want a
  second opinion on, from the change's design, never from a review.
  When a review was read, each of its **blockers and majors** becomes one focus point about the
  code: where to look and what to check. Write it as a point about the code, without counts,
  finding ids, rule names or the word TARS, and do not say a review found it. Blockers first when
  there are more than five. Minors and nits are left out.
- **`testing`:** evidence only, never a claim.
  - a `test-file` item for a changed file that is a test by the project's own conventions;
  - a `commit` item (`sha`: the first 7 or more characters of a hash in `target.commits`) only
    when its subject adds tests or names a test run;
  - what the author says they tested by hand is not evidence: put it in `notes` as
    `The author reports: <what they said>`;
  - nothing to show: `"evidence": []`. The description then says there is none.
- **`knownIssues`:** up to five one-line problems known to be left in the change, or work left
  out on purpose.
- **`risk`:** `low`, `medium` or `high`, why, and how to undo the change. At least `medium` when a
  review has an open major, `high` when it has an open blocker.
- **`deployment`:** only for migrations, configuration, environment variables or infrastructure
  the change needs. **`screenshots`:** only when user-facing UI files changed: one line each on
  what to capture.

## 4. Save it

Run `node ../../scripts/mr.mjs --project <project> --draft .tars/drafts/mr.json <options>` with
the target options from section 2.

- **Exit 1:** the draft is refused and kept, with one `draft: <path>: <problem>` line per problem.
  Fix the draft in place by those lines and run it again, **once**. A second exit 1: the whole
  reply is `TARS could not save the MR description:`, the stderr lines unchanged, one per line,
  then `The draft is in .tars/drafts/mr.json.`
- **Exit 2:** the whole reply is `TARS: <first line of stderr>`.

## 5. Reply

On exit 0 the script prints one JSON line. Its `chat` is the reply: copy it character for character,
as Markdown with the line breaks restored. Do not retype, capitalise, reword or reorder anything in
it, and keep the paths relative as they are (`.tars/mr/<name>.md`, never an absolute path). The
warnings are already in it, so do not repeat them.

- Before it, when it applies: the humor warning line.
- After it, at most one short line under the voice rules, and none when the block says a blocker is
  open in the review. Do not say which target you chose, and do not say that nothing was posted.
- The description to paste is the `.md` file the block names; the title is in the block.
