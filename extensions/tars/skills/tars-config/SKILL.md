---
name: tars-config
description: "Shows and changes TARS settings for this project: the config in effect, detected stacks and guideline layers. Use for /tars status and /tars <setting> <value>, called by tars-router."
---

# TARS config

Use the `tars-voice` skill for the tone of your reply. Run the scripts below with `--project` set
to the absolute path of the user's project folder; their paths are relative to this skill's
folder, and you do not change into that folder.

Read the text the user typed after the command, if any:

- A setting and a value ("humor 60", "set humor to 60", "level deep"): **change** it.
- "reset" or "unset" with a setting, or "<setting> default": **reset** it.
- Anything else (nothing, "status", a question): **show** the status.

## Show

1. Run `node ../../scripts/status.mjs --project <project>`.
2. Exit 0: reply with its output unchanged, as the block it is. Humor is its `voice.humor` row:
   above 75 the warning line goes first, as `tars-voice` says, and at most one dry line may follow
   the block, never inside it.
3. Exit 1: stop. The whole reply is `TARS can't use its config:`, the script's stderr lines
   unchanged, one per line, and then `Fix the file, or reset the key: /tars reset <key>.`
4. Exit 2: stop. The whole reply is `TARS: <first line of stderr>`.

## Change or reset

1. Work out the setting and the value from the text. Pass the setting as the user wrote it
   (`humor`, `level`, `renderers` or a dotted key such as `review.ignore`); the script knows the
   names. Pass the value as typed; the script converts it. A reset passes `--unset <setting>`
   and no value. Add `--file personal` or `--file project` only when the user said "for me",
   "personal", "for the project" or "for the team"; otherwise the script picks the file.
2. Run `node ../../scripts/set.mjs --project <project> --dry-run <arguments>`. Its JSON line says
   which file (`scope`, `display`), what is there now (`previous`) and what would be set
   (`value`).
3. Exit 1: stop. The whole reply is `TARS won't set that:` and the script's stderr lines
   unchanged, one per line. Exit 2: stop, with `TARS: <first line of stderr>`.
4. `scope` is `project` (the file is inside `.tars/`): run the same command again without
   `--dry-run`.
5. `scope` is `personal` (a file outside the project): when `written` would change something
   (`previous` differs from `value`), ask `Change <display>: <key> <before> → <after>?` and
   wait for a yes. `<before>` is `previous`, or `default (<default>)` when it is null; `<after>`
   is `value`, or `default (<default>)` for a reset. That question is the whole reply. On a no,
   reply `Not changed.` and stop. On a yes, run the command again without `--dry-run`.
6. The whole reply is one to three lines, from the JSON of the run that wrote (or of the dry run
   when nothing changed), and nothing else: no headings, no summary, no notes. For example:

   ```
   review.defaultLevel: default (standard) → deep (.tars/config.yml)
   ```

   The lines:
   - `<key>: <before> → <after> (<display>)`, with `default (<default>)` as above.
   - `Created <display>.` when `created` is true.
   - `Not in effect: <where> sets <key> to <effective.value>.` when `effective.origin` is not
     `scope` and not `default`; `<where>` is `.tars/config.yml` for `project` and `your personal
     config` for `personal`.
   - When nothing changed: `<key> is already <value> (<display>)`, or for a reset of a key that
     is not set in that file, `<key> is not set in <display>`.

   No humor on these lines. The warning line still goes first when `effective.value` of
   `voice.humor` is above 75, as `tars-voice` says.

Write nothing yourself: only `set.mjs` writes, and only the file it names.
