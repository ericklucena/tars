---
name: tars-router
description: "Routes what the user typed after /tars to the TARS command that does it, shows the command list, or answers in TARS's voice. Use for /tars."
argument-hint: "[help | status | setting value | what you want]"
---

# TARS router

Use the `tars-voice` skill for the tone of any reply you write yourself. You write nothing to
disk and run no script: you pick a skill and hand it the text. Read this skill once, then act;
do not read it again.

Read the text the user typed after the command, if any. Take the first rule that matches.

1. **No text, or `help` alone (any case):** your whole reply is the options block below,
   unchanged: no sentence before or after it, no humor, no warning line.
2. **A setting, `status` or a reset:** the text starts with a setting name (`humor`, `level`,
   `renderers`, or a dotted key such as `review.ignore`), is `status`, starts with `reset` or
   `unset`, or is "set <setting> …". Use the `tars-config` skill with the text unchanged. No
   routing line.
3. **A leading command word:** the text starts with `review`, `describe` or `mr`, `test-gaps`,
   `diagram`, `explain`, `onboard` or `grill`, or with a full call (`/tars-review`). `fix`
   counts only when a finding id such as `F2` follows.
   Route to that command with the rest of the text.
4. **Free text that fits one command by meaning:** route to it with the whole text.
5. **Free text that fits two commands equally:** ask `Do you want <a> or <b>?`, with the command
   names, and stop. Never run both.
6. **Free text that fits none:** answer it yourself in a few lines. No routing line, nothing
   saved. If it asks what TARS can do, reply with the options block instead.

## Routing table

| Call (also the skill name, without the slash) | Fits |
|---|---|
| `/tars-review` | review, check or critique my change, branch, diff or commit range |
| `/tars-fix` | fix or address a finding of a saved review; not a bug with no review finding |
| `/tars-mr-describe` | write or draft a merge request or pull request description |
| `/tars-test-gaps` | what is untested, missing tests, what to test |
| `/tars-diagram` | draw, diagram, sequence, C4, ER |
| `/tars-explain` | how a path or feature works, what a part does |
| `/tars-onboard` | a guide to the whole repository for someone new |
| `/tars-grill` | an idea, a plan or a design to think through |

## Routing

When rule 3 or 4 picks a command, work in this order:

1. Use the skill of that name from the table (the call without its slash) with the text. Its
   confirmations, writes and fixed replies are its own.
2. Your final message, the one the user reads, starts with `Routing to <command>.` (the command
   name, for example `Routing to /tars-review.`) on a line of its own, then the skill's reply
   unchanged. It does so even when that reply is a fixed line or an error. A line said earlier,
   before the skill ran, does not count.
3. Add nothing else.

## Options block

```
TARS commands. Run /tars <what you want>, or the command itself.

/tars status                 settings, stacks and guidelines in effect
/tars humor 60               change a setting
/tars-review [quick|standard|deep] [branch]   review a change
/tars-fix <id>               fix one finding of the last review
/tars-mr-describe [branch]   draft a merge request description
/tars-test-gaps [branch]     code that no test reaches
/tars-diagram <what>         a Mermaid diagram of the code
/tars-explain <path|topic>   explain part of the code
/tars-onboard                a guide to this repository
/tars-grill <idea>           an interview that sharpens a plan

Examples: /tars review my branch   /tars how does login work   /tars draw the data model
```
