---
name: tars-code-explanation
description: "Explains a path or a topic of the code in a fixed structure (purpose, entry points, flow with a sequence diagram, dependencies, gotchas), grounded in the code, and saves it under .tars/explain/. Use for /tars-explain."
argument-hint: "<path or topic>"
---

# TARS explanation

Run every script below with `--project` set to the absolute path of the user's project
folder; the script paths are relative to this skill's folder, and you do not change into that
folder. Write nothing except the draft in section 6, inside `.tars/drafts/`. For the tone of your
reply follow `../tars-voice/SKILL.md`, with `voice.humor` from the config in section 2; if you
cannot read that file, keep the reply short and plain and go on. The draft and the saved
explanation carry no humor at all.

## 1. Read what the user typed

The whole text is the subject, as typed: a path or a topic. With no text the whole reply is
`TARS: name a path or a topic to explain, such as /tars-explain src/cart.` and you write nothing.

## 2. Config

Run `node ../../scripts/config.mjs --project <project>`. Exit 1: the whole reply is
`TARS can't use its config:` and then the script's stderr lines, unchanged, one per line. Exit 2:
the whole reply is `TARS: <first line of stderr>`. The humor level is `config.voice.humor` in its
output; do not open a config file for it. An explanation reads no guideline files.

## 3. Find the code

Read only what the subject needs: the path itself, or a search for the names in the subject. Then
what calls into it from outside (its entry points) and what it calls, at most two levels away. A
document of the project about the subject (its README, `AGENTS.md`) may be read and cited as a
source. When nothing in the project matches the subject, the whole reply is
`TARS: nothing in this project matches "<subject>".` and you write nothing.

## 4. Write it

Everything is something in the code, named as the code names it. Nothing invented; a guess stays
out. Every item has a one-line `name` and a one-line `text`.

- `purpose`: what the code is for and who uses it, one to three short paragraphs. The first stands
  alone: the chat shows only it.
- `entryPoints`: where calls come in (a route, a command, a public function, a listener), each
  with its `source` (file and lines). At most 5, unless the subject has more public ways in.
- `flow`: `text` is the main path in prose; `diagram` is one `sequence` diagram of it. One path; an
  error path or an alternative is an `alt` block. Every block and every branch has at least one
  step; one that would be empty is left out. At most 8 participants and 30 steps. Each participant
  in the project gets a `source`; people and outside systems (a browser, a third-party API, a
  database server) get none, and at least one participant must have one. Labels are one line. Do
  not write Mermaid: the script writes it from your definition.
- `dependencies`: what the code relies on outside itself: modules of the project, with a `source`;
  libraries, by their package name, and outside services, without one. An empty list when there is
  none.
- `gotchas`: only what the code shows: a surprising default, an order that matters, an error
  swallowed, a retry, a cache, shared state. Not style, not a guess. Each has its `source`. An
  empty list when none was found; never invent one to fill the section.

## 5. The definition

The `document` is an `explanation`; `?` marks an optional key.

| Key | Holds |
|---|---|
| `kind` | `explanation` |
| `title` | one line: what is explained |
| `purpose` | Markdown, at most 1500 characters |
| `entryPoints` | `[{ name, text, source }]`, 1 to 10 |
| `flow` | `{ text, diagram }`, `text` Markdown, `diagram` a `sequence` definition |
| `dependencies` | `[{ name, text, source? }]`, 0 to 20 |
| `gotchas` | `[{ name, text, source }]`, 0 to 10 |

`source` is `{ file, startLine?, endLine? }`: the project-relative file, and the lines when it is
one function or class. A `sequence` diagram is `kind`, `title`, `participants` `[{ id, label,
actor?, source? }]` and `steps`. The `id`s are only names for referring to things inside the
diagram. A step is one of `{ "message": { from, to, text, style } }` (`style` `call`, `reply` or
`async`), `{ "note": { over: [id] or [id, id], text } }` and `{ "block": { type, label, steps,
branches? } }` (`type` `loop`, `opt`, `alt`, `par`, `critical` or `break`; `branches` only for
`alt`, `par` and `critical`, each `{ label, steps }`).

## 6. Write the draft

Write `<project>/.tars/drafts/explain.json`, creating the folders if they are missing and replacing
a draft left by an earlier run. It is the only file you write: `subject` as typed in section 1 and
`document` as in section 5. The script adds the rest.

```json
{
  "subject": "how adding an item to the cart works",
  "document": {
    "kind": "explanation",
    "title": "Adding an item to the cart",
    "purpose": "The cart service keeps what a shopper wants to buy. The cart page calls it.",
    "entryPoints": [
      { "name": "CartService.add", "text": "Adds one item and returns the cart.", "source": { "file": "src/cart/service.ts", "startLine": 10, "endLine": 40 } }
    ],
    "flow": {
      "text": "The page calls `add`; the service updates the cart and returns it.",
      "diagram": {
        "kind": "sequence",
        "title": "Adding an item",
        "participants": [
          { "id": "page", "label": "Cart page" },
          { "id": "cart", "label": "CartService", "source": { "file": "src/cart/service.ts", "startLine": 10, "endLine": 40 } }
        ],
        "steps": [
          { "message": { "from": "page", "to": "cart", "text": "add(item)", "style": "call" } },
          { "message": { "from": "cart", "to": "page", "text": "updated cart", "style": "reply" } }
        ]
      }
    },
    "dependencies": [
      { "name": "CartRepository", "text": "Stores the cart rows.", "source": { "file": "src/cart/repository.ts" } },
      { "name": "uuid", "text": "Makes the id of a new cart." }
    ],
    "gotchas": [
      { "name": "quantity cap", "text": "The quantity is capped at 99 without an error.", "source": { "file": "src/cart/service.ts", "startLine": 22, "endLine": 24 } }
    ]
  }
}
```

## 7. Save it

Run `node ../../scripts/document.mjs --project <project> --draft .tars/drafts/explain.json`.

- **Exit 1:** the draft is refused and kept, with one `draft: <path>: <problem>` line per problem.
  Fix the draft in place by those lines and run it again, **once**. An item whose problem you
  cannot fix, such as a file that is not in the project or a block with no steps, is removed. A
  second exit 1: the whole reply is `TARS could not save the explanation:`, the stderr lines
  unchanged, one per line, then `The draft is in .tars/drafts/explain.json.`
- **Exit 2:** the whole reply is `TARS: <first line of stderr>`.

## 8. Reply

On exit 0 the script prints one JSON line. Its `chat` is your whole answer: copy it character for
character, as Markdown with the line breaks restored. Do not retype, reword or reorder anything in
it, and keep the paths relative as they are. The warnings are already in it, so do not repeat them.
It is the answer itself, not something to summarise.

- Before it, only the humor warning line, when it applies. Start your reply with the block itself:
  no introduction, and do not say that you copied it or explain what you decided about humor or
  the reply.
- After it, at most one short line under the voice rules. Anything else you noticed about the code
  belongs in the explanation's `purpose` or `gotchas`, not in the reply.
- The saved explanation is the `.md` file the block names; the `.json` next to it is the same
  content for tools.
