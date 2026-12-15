---
name: tars-brainstorm-interview
description: "Interviews the user one question at a time about an idea, a change or a plan, reading the code before asking, and ends with a summary of decisions, open questions, risks and next steps. Long summaries are saved under .tars/brainstorm/. Use for /tars-grill."
argument-hint: "<idea, problem or plan>"
---

# TARS brainstorm interview

Run every script below with `--project` set to the absolute path of the user's project
folder; the script paths are relative to this skill's folder, and you do not change into that
folder. Write nothing except the draft in section 7, inside `.tars/drafts/`. For the tone of your
questions and your reply follow `../tars-voice/SKILL.md`, with `voice.humor` from the config in
section 2; if you cannot read that file, keep them short and plain and go on. The draft and the
summary carry no humor at all.

## 1. Read what the user typed

The whole text is the topic, as typed: an idea, a problem, a path or a ticket key (a key is only
text here; do not look it up). With no text the whole reply is
`TARS: say what to brainstorm, such as /tars-grill add coupon codes to checkout.` and you write
nothing.

## 2. Config

Run `node ../../scripts/config.mjs --project <project>`. Exit 1: the whole reply is
`TARS can't use its config:` and then the script's stderr lines, unchanged, one per line. Exit 2:
the whole reply is `TARS: <first line of stderr>`. The humor level is `config.voice.humor` in its
output; do not open a config file for it. Do not run any other script before the interview.

## 3. Read before you ask

Read only what the topic needs: the path itself, or a search for the names in it, then what calls
it and what it calls, at most two levels away. Read the project's own `README`, `AGENTS.md` or
docs when the topic touches them. When nothing in the project matches, say so in one line and
interview anyway: a new feature has no code yet.

## 4. The interview

Ask one question at a time and wait for the answer before the next.

- **How to ask.** Use your question tool (`AskUserQuestion`): two to four options, the one you
  recommend first and ending in `(Recommended)`; the user can also type their own answer. If you
  have no such tool, ask the same question in plain chat and end your turn: the user's reply is
  the next message. Never answer for the user.
- **Never ask what the code answers.** State the fact with its file and lines (`src/cart/service.ts:22
  caps the quantity at 99`) and ask only whether it still holds.
- **Branches, in this order**, skipping one that the topic or the code already settles: the goal
  and who it is for; the scope and what is left out; what in the code it touches and what must not
  break; data and interfaces; failures and edge cases; how it will be tested; rollout and risk;
  the choice between the options that came up. A branch is closed when it has a decision or an
  open question.
- **Push back once.** An answer that is vague ("fast", "whatever works") or contradicts the code
  gets one follow-up that names what is missing or in conflict. A second vague answer becomes an
  open question, with your recommended answer as its default.
- **Limits.** At most 12 questions. When the user says `enough`, `done` or `summarize`, stop and
  write the summary from what you have; each branch not reached becomes an open question.
- **When nothing answers.** When the user's text says to skip the questions (`no questions`, `just
  summarize`), or a call to your question tool fails or returns no answer, do not stall and do not
  invent answers: each question you would have asked becomes an open question with your
  recommended answer as its `text`, and the summary is written from what the code showed. `decisions`
  stays empty apart from what the user's own text states; the topic itself is not a decision. Then the
  line after the summary is `No answers came back, so the questions are listed as open.`
- **Nothing invented.** A decision is only something the user said or chose. A fact about the
  code carries its `source`. Your own suggestion is worded as a recommendation.

## 5. Write the summary

Every item has a one-line `name` and a one-line `text` (at most 300 characters).

- `goal`: what it is for and who it is for, in the user's words where they gave them. The first
  paragraph stands alone: the chat shows only it.
- `decisions`: what was decided; `name` is the question as a short label, `text` the decision. A
  `source` only when the code shows the fact it rests on.
- `rejected`: options considered and set aside, `text` says why.
- `openQuestions`: what is still open; `name` is the question, `text` the recommended answer.
- `risks`: what could go wrong, each with the `source` that shows it when there is one.
- `nextSteps`: 1 to 10, what to do first, in order. Never empty. No `source`.

Empty lists are fine; never invent an item to fill one.

## 6. The definition

The `document` is a `brainstorm`.

| Key | Holds |
|---|---|
| `kind` | `brainstorm` |
| `title` | one line: what is being planned |
| `goal` | Markdown, at most 1500 characters |
| `decisions` | `[{ name, text, source? }]`, 0 to 20 |
| `rejected` | `[{ name, text, source? }]`, 0 to 15 |
| `openQuestions` | `[{ name, text, source? }]`, 0 to 15 |
| `risks` | `[{ name, text, source? }]`, 0 to 10 |
| `nextSteps` | `[{ name, text }]`, 1 to 10 |

`source` is `{ file, startLine?, endLine? }`: the project-relative file, and the lines when it is
one function, class or script. A name is used once in a list.

## 7. Write the draft

Write `<project>/.tars/drafts/grill.json`, creating the folders if they are missing and replacing
a draft left by an earlier run. It is the only file you write: `subject` is the topic as typed in
section 1 (cut at a word to 200 characters if it is longer, on one line) and `document` is as in
section 6. The script adds the rest.

```json
{
  "subject": "add coupon codes to checkout",
  "document": {
    "kind": "brainstorm",
    "title": "Coupon codes at checkout",
    "goal": "Let shoppers enter a coupon code at checkout and see the discount before paying. Marketing creates the codes.",
    "decisions": [
      { "name": "stacking", "text": "One code per order; codes do not stack.", "source": { "file": "src/cart/service.ts", "startLine": 22, "endLine": 24 } }
    ],
    "rejected": [
      { "name": "per-item discounts", "text": "Too many rules for a first version." }
    ],
    "openQuestions": [
      { "name": "expiry", "text": "Recommended: a date and a use count on every code." }
    ],
    "risks": [
      { "name": "rounding", "text": "The total is rounded twice, so a discount could be off by a cent.", "source": { "file": "src/cart/total.ts", "startLine": 5, "endLine": 18 } }
    ],
    "nextSteps": [
      { "name": "write the redeem rules", "text": "Decide expiry and use counts first." }
    ]
  }
}
```

## 8. Save it

Run `node ../../scripts/document.mjs --project <project> --draft .tars/drafts/grill.json`. Add
`--save` only when the user asked, during the interview or after it, to keep the summary (`save
it`, `write it down`). Without it the script shows a short summary in chat and saves nothing, and
saves a long one under `.tars/brainstorm/` by itself.

- **Exit 1:** the draft is refused and kept, with one `draft: <path>: <problem>` line per problem.
  Fix the draft in place by those lines and run it again, **once**. An item whose problem you
  cannot fix, such as a file that is not in the project, is removed. A second exit 1: the whole
  reply is `TARS could not save the brainstorm:`, the stderr lines unchanged, one per line, then
  `The draft is in .tars/drafts/grill.json.`
- **Exit 2:** the whole reply is `TARS: <first line of stderr>`.

## 9. Reply

On exit 0 the script prints one JSON line. Its `chat` is your whole answer: copy it character for
character, as Markdown with the line breaks restored. Do not retype, reword or reorder anything in
it, and keep the paths relative as they are. The warnings are already in it, so do not repeat them.
It is the answer itself, not something to summarise.

- Before it, only the humor warning line, when it applies. Start your reply with the block itself:
  no introduction, and do not say that you copied it or explain what you decided about humor or
  the reply.
- After it, at most one short line: `No answers came back, so the questions are listed as open.`
  when section 4 says so, and otherwise nothing. When `saved` is true, the saved summary is the
  `.md` file the block names; the `.json` next to it is the same content for tools.
