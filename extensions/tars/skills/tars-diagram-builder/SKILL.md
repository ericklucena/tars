---
name: tars-diagram-builder
description: "Draws a Mermaid diagram (sequence, component, C4 or ER) of a flow, a folder or the data model, grounded in the code, and saves it under .tars/diagrams/. Use for /tars-diagram."
argument-hint: "[sequence|component|c4 [context|container|component]|er] [what to draw]"
---

# TARS diagram

Run every script below with `--project` set to the absolute path of the user's project
folder; the script paths are relative to this skill's folder, and you do not change into that
folder. Write nothing except the draft in section 6, inside `.tars/drafts/`. For the tone of your
reply follow `../tars-voice/SKILL.md`, with `voice.humor` from the config in section 2; if you
cannot read that file, keep the reply short and plain and go on. The draft and the saved diagram
carry no humor at all.

## 1. Read what the user typed

| Text | Meaning |
|---|---|
| first word `sequence`, `component`, `c4` or `er` | the kind; the rest is the subject |
| after `c4`, the word `context`, `container` or `component` | the C4 level; with none, `container` |
| nothing else, or no text | the subject is `the whole project` |
| anything else | the subject, as typed |

With no kind, pick one from the subject:

| Subject | Kind |
|---|---|
| a flow, a request, a call, "how … works", "what happens when …" | `sequence` |
| the data model, tables, entities, a schema, persistence | `er` |
| the system and who uses it, its neighbours, "C4" | `c4`, level `context` |
| a folder, a module, the project, "architecture", anything else | `component` |

## 2. Config

Run `node ../../scripts/config.mjs --project <project>`. Exit 1: the whole reply is
`TARS can't use its config:` and then the script's stderr lines, unchanged, one per line. Exit 2:
the whole reply is `TARS: <first line of stderr>`. The humor level is `config.voice.humor` in its
output; do not open a config file for it.

## 3. Find the code

Read only what the subject needs: the path itself, or a search for the names in the subject, then
what that code calls and what calls it, at most two levels away. When nothing in the project
matches the subject, the whole reply is `TARS: nothing in this project matches "<subject>".` and
you write nothing.

## 4. Draw it

- Every participant, node, element and entity is something in the code, labelled with its name
  there (a class, a module, a function, a table). Nothing invented; a guess stays out.
- Each one that is in the project gets a `source`: the file, and the lines when it is one function
  or class. People and external systems (a browser, a third-party API, a database server) get none.
  At least one item must have a source.
- Readable size: at most 8 participants and 30 steps in a sequence, 15 nodes in a component diagram,
  12 elements in C4, 10 entities in ER. With more, keep what the subject is about, and say in
  `description` what was left out.
- A sequence shows one path; an error path or an alternative is an `alt` block, not a second
  diagram. Every block and every branch has at least one step; one that would be empty is left out. ER attributes are the persisted fields, with the types as the code writes them.
- Labels are one line. In C4 and ER a label has no double quote. Do not write Mermaid: the script
  writes it from your definition.
- `description` says in one or two sentences what is shown and what was left out.

## 5. The definition

The `ids` are only names for referring to things inside the definition. These are the keys of each
kind; `?` marks an optional key.

| Kind | Keys |
|---|---|
| `sequence` | `participants` `[{ id, label, actor?, source? }]`, `steps` |
| `component` | `direction?` (`LR` or `TB`), `groups?` `[{ id, label, source? }]`, `nodes` `[{ id, label, shape, group?, source? }]`, `edges` `[{ from, to, label?, style }]` |
| `c4` | `level`, `boundaries?` `[{ id, label, source? }]`, `elements` `[{ id, type, label, technology?, description?, store?, external?, boundary?, source? }]`, `relations` `[{ from, to, label, technology? }]` |
| `er` | `entities` `[{ id, label, attributes: [{ type, name, keys?, comment? }], source? }]`, `relationships` `[{ from, to, fromCardinality, toCardinality, identifying, label }]` |

Every kind also has `kind`, `title` and `description?`. The words:

- `shape` is `component`, `store` or `external`; an edge `style` is `solid` or `dotted`.
- a step is one of `{ "message": { from, to, text, style } }` (`style` `call`, `reply` or
  `async`), `{ "note": { over: [id] or [id, id], text } }` and `{ "block": { type, label, steps,
  branches? } }` (`type` `loop`, `opt`, `alt`, `par`, `critical` or `break`; `branches` only for
  `alt`, `par` and `critical`, each `{ label, steps }`).
- a C4 element `type` is `person`, `system`, `container` or `component`; `store` is `db` or
  `queue`; `technology` only on a container or component. At the `context` level only people and
  systems; at `container` also containers.
- an attribute's `keys` are `PK`, `FK` or `UK`; a relationship's cardinalities are `zero-or-one`,
  `exactly-one`, `zero-or-more` or `one-or-more`, and `identifying` is true or false.

## 6. Write the draft

Write `<project>/.tars/drafts/diagram.json`, creating the folders if they are missing and replacing
a draft left by an earlier run. It is the only file you write: `subject` as decided in section 1
and `diagram` as in section 5. The script adds the rest.

```json
{
  "subject": "how adding an item to the cart works",
  "diagram": {
    "kind": "sequence",
    "title": "Adding an item to the cart",
    "description": "The call from the page to the cart service. Stock checks are left out.",
    "participants": [
      { "id": "page", "label": "Cart page" },
      { "id": "cart", "label": "CartService", "source": { "file": "src/cart/service.ts", "startLine": 10, "endLine": 40 } }
    ],
    "steps": [
      { "message": { "from": "page", "to": "cart", "text": "add(item)", "style": "call" } },
      { "message": { "from": "cart", "to": "page", "text": "updated cart", "style": "reply" } }
    ]
  }
}
```

## 7. Save it

Run `node ../../scripts/diagram.mjs --project <project> --draft .tars/drafts/diagram.json`.

- **Exit 1:** the draft is refused and kept, with one `draft: <path>: <problem>` line per problem.
  Fix the draft in place by those lines and run it again, **once**. An item whose problem you
  cannot fix, such as a file that is not in the project or a block with no steps, is removed. A second exit 1: the whole
  reply is `TARS could not save the diagram:`, the stderr lines unchanged, one per line, then
  `The draft is in .tars/drafts/diagram.json.`
- **Exit 2:** the whole reply is `TARS: <first line of stderr>`.

## 8. Reply

On exit 0 the script prints one JSON line. Its `chat` is your whole answer: copy it character for
character, as Markdown with the line breaks restored, the Mermaid block included when there is one.
Do not retype, reword or reorder anything in it, and keep the paths relative as they are. The
warnings are already in it, so do not repeat them.

- Before it, only the humor warning line, when it applies. Start your reply with the block itself:
  no introduction, and do not say that you copied it or explain what you decided about humor, the
  kind or the reply.
- After it, at most one short line under the voice rules. Anything else you noticed about the code
  belongs in the diagram's `description`, not in the reply.
- The saved diagram is the `.md` file the block names; the `.mmd` next to it is the Mermaid alone.
