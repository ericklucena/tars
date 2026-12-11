---
name: tars-project-context
description: "Loads what TARS knows about the current project: config, detected stacks and the guidelines that apply, in order. Use before any TARS command that reviews, describes or explains code."
---

# TARS project context

Run both scripts with `--project` set to the absolute path of the user's project folder. The
script paths are relative to this skill's folder; do not change into that folder to run them.
They only read.

1. `node ../../scripts/config.mjs --project <project>` prints the config in effect as JSON.
2. `node ../../scripts/guidelines.mjs --project <project>` prints the project root, the TARS
   version, the detected stacks, and the guideline sources in three layers, with warnings.

## If a script fails

- **Exit 1** (invalid config): stop the command. The whole reply is the line
  `TARS can't use its config:` and then the script's stderr lines, unchanged, one per line, with
  no bullets and nothing added:

  ```
  TARS can't use its config:
  .tars/config.yml:2: voice.humor: must be an integer from 0 to 100 (got 150)
  config: 1 problem
  ```

- **Exit 2** (the script cannot run): stop the command. The whole reply is
  `TARS: <first line of stderr>`.

Do not guess past a failed script.

## Read the guidelines

Read the files the `guidelines` script lists, layer by layer, in the order given: `project`,
then `stack`, then `baseline`. Read nothing it did not list. A source that has `paths` (a
`.claude/rules` file) applies only to changed files that match one of those patterns.

- **Precedence.** On a conflict a higher layer wins: project over stack over baseline. Inside the
  project layer an earlier source wins. Stacks do not outrank each other.
- **Citing a rule.** A rule from a stack or baseline file is cited as `<folder>/<area>#<id>`,
  for example `baseline/security#injection`. A finding that no rule backs cites
  `baseline/general`. A project-layer source is cited as `project:<id>`, with the sentence
  relied on quoted verbatim.

## Keep for the command that called you

- `root`, `tarsVersion`, and the config in effect.
- The stack names.
- The source list: for each source its `layer` and `id`, and its `kind`, `profile` or `paths`
  where the script gives them. Any output that uses guidelines carries this list.
- The script warnings. The command shows each one once, at the end of its chat reply, under
  `Warnings:`, one per line, unchanged, unless its own output already lists them (the
  `/tars-review` chat block does).

Write nothing anywhere.
