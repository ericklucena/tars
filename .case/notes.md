## 4.1 Approach, questions and known issues in the MR schema

From the before/after comparison on cde06c2: the description was a changelog, with no reason and
no design. Fields to agree in the spec:
- `approach`: Markdown, 1 to 3 short paragraphs, required: how it behaved before and how it
  behaves now, the key decision and why, and the alternative set aside when there was one.
- `reviewerGuide.start`: kept as files, plus an optional `skip` list (bundles, generated files,
  wiring) so the reading order can say what not to read.
- `reviewerGuide.questions`: 0 to 3 decisions the author wants a second opinion on, from the
  change's design, never from review findings (those stay in `focus`, M3).
- `knownIssues`: 0 to 5 lines, things known broken or left out on purpose.
- `changes`: optional.
`mr.v1` and `mr-draft.v1` stay readable for saved descriptions, or are dropped: decide in the
spec. Update architecture.md § MR description, product.md M1, agent-index.

## 4.2 Render a description sized to the change

The form is chosen by the script, never the model, from the target's numbers: short when the
change is in one area and at most 100 changed lines, leaving out files in `notReviewed`. Short
form: Summary (ticket link on its first line), How it was tested, Risk in one line. Full form:
Summary, Approach, Reviewer guide (reading order, what matters, questions), Known issues, How it
was tested, Risk and rollback, then Deployment and Screenshots as today; `changes` in
`<details>`. The chat block names the form. Expected snapshots for both forms and the worst case.

## 4.3 The skill writes for a reader and asks for the reason

- Who reads it: a teammate who has not seen the ticket, reading between other tasks; after the
  summary and approach they can say why and how.
- Prose rules: behaviour, not symbols; no file-by-file lists; no restating the diff.
- The example: the "after" version of cde06c2, with the reason marked as the author's.
- The question, asked once and before drafting, only when no reason is in the commits, the
  branch, the ticket key or the note. Where it cannot ask (headless runs), draft without it and
  add a fixed chat line asking for a rerun with a note. Wording agreed in the spec.
- Read the Junie and Claude Code docs on skills that ask (extension-format.md) first.

## 4.4 An optional diagram in the approach, and its before

Every diagram is optional; most descriptions have none. Reuse `src/core/diagram` as
`src/core/document` does for `flow.diagram`: schema reference, `validateDiagram`, the file
checks, `renderMermaid`. At most two diagrams per description, each in a fixed place (this step
and 4.5), none in the short form.
- `approach.diagram`: `sequence` or `component`; the check refuses `c4` and `er`. Draw it when a
  request or call path changes across three or more parts (sequence), or a component is added,
  removed or moved between parts (component). Not for a change within one module, a rename,
  config, dependencies or tests.
- `approach.before`: only with `approach.diagram` and of the same kind; refused otherwise.
  Rendered as **Before** then **After**. Draw it only when the flow was restructured (a step
  moved, removed or replaced), not when it was extended. Its file checks: decide in the spec
  whether its parts are checked against the base revision, since they may name code the change
  removed.
- A diagram shows only the parts the change touches and their direct neighbours, at most about
  8 nodes.

## 4.5 An optional ER diagram for migrations

`deployment.diagram`: `er` only, and only with `deployment` text. Draw it when a migration adds,
removes or changes tables, columns that carry relations, or the relations themselves; not for an
index, a data backfill or a column that relates to nothing. Only the changed entities and those
they relate to directly. Rendered under Migrations and deployment, after the text. The skill's
rule lands in the same change. If it grows past S, it is the 4.4 code path with a third place.

## 4.6 Evaluate the new descriptions

New `case.json` keys: `expect.form` (`short` or `full`) and `expect.diagrams`, an object with
`approach`, `before` and `deployment`, each `true`, `false` or left out. The checker adds:
approach present in the full form, no Ticket section without a key, each diagram place as
expected. Cases: a small change (no diagram), a restructured flow (approach and before), a
migration (deployment ER). Prose quality is not scored. Run on `gpt-6-luna` and
`claude-haiku-5-5` at effort `low`; record the reason question in runs that can ask and the
fallback line in headless runs.

## 4.7 Accept SQL column types in ER diagrams

From the 4.6 baseline: all three Junie `refund-untested` runs drew the deployment ER and were
refused for `DECIMAL(12, 2)`, which fails the attribute type pattern
`^[A-Za-z][A-Za-z0-9_()\[\]-]{0,39}$`. Read Mermaid's ER documentation for what an attribute type
may hold, and confirm with `mmdc`. Either widen the pattern (spaces, commas) and have the renderer
write a form Mermaid accepts, or keep the pattern and normalise in the renderer; decide in the
spec. Bump `diagram.v1`, note it in architecture.md; `/tars-diagram` and explanations share it.

## 4.8 Make the draft rules on focus and empty lists hard to miss

From the 4.6 baseline (Junie, `gpt-6-luna`, low): `page-size` lost 2 runs (`reviewerGuide.focus`
missing; `skip: []` and `questions: []`), `refund-untested` had `focus` missing and `deployment`
as an object next to the ER type problem. The one retry fixed only one problem at a time. Options
discussed: (a) each rule once, beside its key, in the skill; (b) the script accepts and
normalises the harmless forms; (c) the refusal names what to write. Recommended: (c) and (a); (b)
would hide model mistakes the evaluation should see.

## 4.9 Draw the approach diagram and its before when they belong

From the 4.6 baseline: in `stock-check` Junie drew no diagram in 3 runs and its logs never mention
one; Claude Code drew the approach but no before. Causes found in the skill: `diagrams` has no
bullet in the section 4 key list (the model walks that list), the paragraph opens with "rarely" and
"Most descriptions have none", and the JSON example has no diagram. Add a `diagrams` bullet after
`approach` with the trigger questions, lead the paragraph with the triggers. A second example only
if this is not enough. `stock-check` was corrected after the 4.6 runs (only
`OrderPlacementTest.java` expected, `fix` accepted): rescore the 4.6 results, then run a new
baseline on both tools that measures 4.7 to 4.9, watching that `page-size` and `missing-order`
still get no diagram.

