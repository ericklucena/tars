---
name: tars-fix
description: "Fixes one finding of a saved TARS review: checks it against the code, shows the change and edits only after a yes. Use for /tars-fix."
argument-hint: "<finding id> [review file] [instruction]"
---

# TARS fix

Until the user answers yes to `Apply this change?` (section 4), edit and create no file in the
project. Naming a finding is not a yes, and neither is a run that cannot ask.

Run every script below with `--project` set to the absolute path of the user's project folder; the
script paths are relative to this skill's folder, and you do not change into that folder.

## 1. Read what the user typed

- **Finding id:** `F2` or `f2`.
- **Review file:** a word that contains `.tars/reviews/` or starts with a date and time such as
  `2026-12-10T14-30-05`.
- **Instruction:** all other text, the user's wish for how to fix it.

With two or more ids, the whole reply is `TARS fixes one finding per call: /tars-fix <first id>`.

## 2. Get the finding

Run `node ../../scripts/finding.mjs --project <project> --id <id>`, adding
`--review <review file>` when the user named one. It only reads. Never read the review files
yourself to choose a finding. Run it once: its answer does not change.

- **Exit 2:** the whole reply is `TARS: <first line of stderr>`.
- **No id:** run it without `--id`. The whole reply is `Which finding? /tars-fix <id>`, then one
  `- <severity> <id> <file> <title>` line per entry of `findings`, then `Review: <review.file>`.

With the finding, follow `../tars-project-context/SKILL.md` to load the config and the guidelines,
and `../tars-voice/SKILL.md` for the tone of your reply, with `voice.humor` from that config. If
you cannot read a skill file, keep the reply short and plain and go on.

## 3. Check that it still holds

`place.state` says where the finding's code is now:

| State | Meaning |
|---|---|
| `current` | At `place.startLine` to `place.endLine`, as reviewed |
| `moved` | Now at those lines |
| `file` | The finding is about the whole file, and its evidence is there |
| `removed-code` | It is about code the change deleted |
| `changed` | The file no longer holds the evidence |
| `missing` | The file is gone |

With `changed` or `missing`, look at `branch`. When `reviewed` is not null and differs from
`current`, the whole reply is
`TARS: <id> is not in this code. The review is of <reviewed>; you are on <current>.`, with
`a detached HEAD` for a null `current`. Never switch branches. On the same branch an earlier fix
may have touched those lines: read the code and judge whether the problem is still there.

Read the file, every `related` place, the callers you need, and the rule the finding cites.
`detail` says what is wrong. `suggestion` is a starting point: never paste its `code` without
reading the code around it, since its `original` may be out of date.

When the finding is wrong or already fixed, the whole reply is
`Not changed: <one or two lines why>.`

## 4. Show the change and ask

Your final message is the preview itself, with the diff in it. Do not summarise it, describe it or
put a report of your own around it: the user can only say yes to a diff they see.

````
<id> · <severity> · <title>
<review file>

<one or two lines: what changes and why>

```diff
<every edit>
```

Then I run: <test command, or "no tests found">
Apply this change?
````

The diff holds every edit you will make. Fix only this finding, by the project's guidelines before
the stack's and the baseline's, and follow the user's instruction. When the finding is wrong
behaviour and a test file for that code already exists, add or adjust a test there, and show it in
the same diff. Find the narrowest command that runs the tests nearest the change.

Then stop and wait. On a no, the whole reply is `Not changed.`

## 5. Apply and test

On a yes, make exactly the edits shown, then run the command shown. Do not commit, and leave the
saved review as it is.

Another edit, also to repair a failing test, needs a new preview as in section 4 and another yes.
Do not revert on your own.

## 6. Reply

At most 6 lines: what changed, the command run and its result, and anything left open. A failing
test is reported with its output. No humor when the finding is a blocker. Do not offer to fix the
next finding.
