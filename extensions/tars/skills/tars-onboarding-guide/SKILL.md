---
name: tars-onboarding-guide
description: "Writes an onboarding guide for the whole repository in a fixed structure (what it does, how to run, how to test, architecture with a component diagram, conventions, where to start), grounded in the code, and saves it under .tars/onboarding/. Use for /tars-onboard."
argument-hint: "(no text needed)"
---

# TARS onboarding guide

Run every script below with `--project` set to the absolute path of the user's project
folder; the script paths are relative to this skill's folder, and you do not change into that
folder. Write nothing except the draft in section 6, inside `.tars/drafts/`. For the tone of your
reply follow `../tars-voice/SKILL.md`, with `voice.humor` from the config in section 2; if you
cannot read that file, keep the reply short and plain and go on. The draft and the saved guide
carry no humor at all.

## 1. Read what the user typed

Nothing: the guide is of the whole project, whatever text came after the command. Do not treat it
as a subject or a folder.

## 2. Config and the project's guideline files

Run `node ../../scripts/config.mjs --project <project>`. Exit 1: the whole reply is
`TARS can't use its config:` and then the script's stderr lines, unchanged, one per line. Exit 2:
the whole reply is `TARS: <first line of stderr>`. The humor level is `config.voice.humor` in its
output; do not open a config file for it.

Then run `node ../../scripts/guidelines.mjs --project <project>`, with the same two replies for
exit 1 and exit 2. Its output lists the detected stacks, with the files that matched them (the
build files), and the guideline files in three layers. Use the `project` layer only: those are
the project's own files. The `stack` and `baseline` layers are TARS's rules, not this project's
conventions; do not read them.

## 3. Find the code

Read the project-layer guideline files, the build files the stacks matched, the README, CI
configuration and scripts at the root, and the folders up to two levels down. Follow the entry
points they lead to, then what the architecture needs, at most two levels away. When the project
has no file outside `.git/` and `.tars/`, the whole reply is
`TARS: this project has no files to describe.` and you write nothing.

## 4. Write it

Everything is something in the project. Nothing invented; a guess stays out. Every item has a
one-line `name` and a one-line `text`.

- `whatItDoes`: what the project does and who uses it, one to three short paragraphs. The first
  stands alone: the chat shows only it.
- `howToRun`: `requirements` are the runtimes, tools and services with the versions the project
  states, each with the `source` that says so. `commands` are what installs, builds or runs it:
  a command the project writes down (a script in a build file, a Makefile target, a line of the
  README or of CI) or one its build tool runs by its own convention, cited at the build file.
  Never a command you remember from outside the project. `text` is for setup that is not a
  command (a file to copy, an account to create); leave it out when there is none. Empty lists
  when nothing is found.
- `howToTest`: the same for the commands that run the tests.
- `architecture`: `text` is the main parts and how they connect, in prose; `diagram` is one
  `component` diagram: the top-level areas as `groups`, the modules as `nodes`, what calls what
  as `edges`, a database as a `store` node and an outside service as an `external` node. At most
  15 nodes. Every node in the project has a `source`: a file, never a folder, so cite the file
  that defines the part (its index, its main class or its build file). A group may have none;
  an outside service or a database server has none. Labels are one line. Do not write Mermaid:
  the script writes it from your definition.
- `conventions`: first rules the project's own guideline files state, then a pattern the code
  keeps in several places, cited at one example. Not style advice, not a rule from TARS, not a
  guess. Each has its `source`. An empty list when none was found; never invent one to fill the
  section.
- `whereToStart`: 1 to 5 files a newcomer should read first, in reading order, each with the
  reason in its `text`.

## 5. The definition

The `document` is an `onboarding`; `?` marks an optional key.

| Key | Holds |
|---|---|
| `kind` | `onboarding` |
| `title` | one line: the project's name or what it is |
| `whatItDoes` | Markdown, at most 1500 characters |
| `howToRun` | `{ text?, requirements, commands }`: `requirements` `[{ name, text, source? }]`, 0 to 10; `commands` `[{ command, text, source }]`, 0 to 10 |
| `howToTest` | `{ text?, commands }`, `commands` as above |
| `architecture` | `{ text, diagram }`, `text` Markdown, `diagram` a `component` definition |
| `conventions` | `[{ name, text, source }]`, 0 to 15 |
| `whereToStart` | `[{ name, text, source }]`, 1 to 10 |

`source` is `{ file, startLine?, endLine? }`: the project-relative file, and the lines when it is
one function, class or script. A `component` diagram is `kind`, `title`, `direction?` (`LR` or
`TB`), `groups?` `[{ id, label, source? }]`, `nodes` `[{ id, label, shape, group?, source? }]` and
`edges` `[{ from, to, label?, style }]`. The `id`s are only names for referring to things inside
the diagram. `shape` is `component`, `store` or `external`; an edge `style` is `solid` or `dotted`.

## 6. Write the draft

Write `<project>/.tars/drafts/onboarding.json`, creating the folders if they are missing and
replacing a draft left by an earlier run. It is the only file you write: `subject` is the name of
the project's folder, and `document` is as in section 5. The script adds the rest.

```json
{
  "subject": "shop-web",
  "document": {
    "kind": "onboarding",
    "title": "Shop web",
    "whatItDoes": "A storefront for browsing products and paying for a cart. Shoppers use it in the browser.",
    "howToRun": {
      "text": "Copy `.env.example` to `.env` before the first start.",
      "requirements": [
        { "name": "Node 24", "text": "The version `engines` asks for.", "source": { "file": "package.json", "startLine": 5, "endLine": 7 } }
      ],
      "commands": [
        { "command": "npm install", "text": "Installs the packages.", "source": { "file": "package.json", "startLine": 8, "endLine": 8 } },
        { "command": "npm run dev", "text": "Starts the dev server.", "source": { "file": "package.json", "startLine": 9, "endLine": 9 } }
      ]
    },
    "howToTest": {
      "commands": [
        { "command": "npm test", "text": "Runs the unit tests once.", "source": { "file": "package.json", "startLine": 10, "endLine": 10 } }
      ]
    },
    "architecture": {
      "text": "The cart page calls the cart service, which keeps carts in a table.",
      "diagram": {
        "kind": "component",
        "title": "Shop web",
        "groups": [{ "id": "cart", "label": "Cart" }],
        "nodes": [
          { "id": "page", "label": "CartPage", "shape": "component", "group": "cart", "source": { "file": "src/cart/page.ts" } },
          { "id": "svc", "label": "CartService", "shape": "component", "group": "cart", "source": { "file": "src/cart/service.ts", "startLine": 10, "endLine": 40 } },
          { "id": "db", "label": "carts table", "shape": "store" }
        ],
        "edges": [
          { "from": "page", "to": "svc", "label": "add(item)", "style": "solid" },
          { "from": "svc", "to": "db", "style": "solid" }
        ]
      }
    },
    "conventions": [
      { "name": "quantity cap", "text": "Quantities are capped in the service, not the page.", "source": { "file": "src/cart/service.ts", "startLine": 22, "endLine": 24 } }
    ],
    "whereToStart": [
      { "name": "src/cart/service.ts", "text": "The core rules of the cart.", "source": { "file": "src/cart/service.ts", "startLine": 10, "endLine": 40 } },
      { "name": "src/cart/page.ts", "text": "How the page calls the service.", "source": { "file": "src/cart/page.ts" } }
    ]
  }
}
```

## 7. Save it

Run `node ../../scripts/document.mjs --project <project> --draft .tars/drafts/onboarding.json`.

- **Exit 1:** the draft is refused and kept, with one `draft: <path>: <problem>` line per problem.
  Fix the draft in place by those lines and run it again, **once**. An item whose problem you
  cannot fix, such as a file that is not in the project or a folder instead of a file, is
  removed. A second exit 1: the whole reply is `TARS could not save the guide:`, the stderr lines
  unchanged, one per line, then `The draft is in .tars/drafts/onboarding.json.`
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
  belongs in the guide's `conventions` or `whatItDoes`, not in the reply.
- The saved guide is the `.md` file the block names; the `.json` next to it is the same content
  for tools.
