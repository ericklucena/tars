import assert from "node:assert/strict";
import { test } from "node:test";
import { er, sequence } from "./diagram-data.ts";
import { buildMr } from "./draft.ts";
import { draft, SHA_A, target } from "./test-data.ts";
import { MR_SCHEMA_VERSION } from "./types.ts";
import { validateMr } from "./validate.ts";

const NOW = new Date(2026, 11, 12, 10, 0, 0);
const ticket = {
  key: "ABC-123",
  url: "https://jira.example.test/browse/ABC-123",
  from: "branch" as const,
  others: [],
};
const review = {
  file: ".tars/reviews/x.json",
  level: "standard" as const,
  createdAt: "2026-12-10T14:30:05+01:00",
  open: { blocker: 0, major: 1 },
};
const FORMAT = "{key} {type}: {summary}";

const build = (over: Partial<Parameters<typeof buildMr>[0]> = {}) =>
  buildMr({
    draft: draft(),
    target: target(),
    ticket,
    review,
    titleFormat: FORMAT,
    ignore: [],
    version: "0.3.0",
    now: NOW,
    ...over,
  });

test("the ticket's title is kept when given, and a missing ticket stays missing", () => {
  assert.equal(build({ ticketSummary: "Sign in" }).ticket?.summary, "Sign in");
  assert.equal(build({ ticket: null, ticketSummary: "Sign in" }).ticket, null);
});

test("the script fills what the model does not write", () => {
  const mr = build();
  assert.equal(mr.schemaVersion, MR_SCHEMA_VERSION);
  assert.deepEqual(mr.tool, { name: "tars", version: "0.3.0" });
  assert.match(mr.createdAt, /^2026-12-12T10:00:00[+-]\d\d:\d\d$/);
  assert.deepEqual(mr.ticket, { ...ticket, summary: null });
  assert.deepEqual(mr.review, review);
  assert.deepEqual(mr.warnings, ["something to know"]);
  assert.equal(mr.title.text, "ABC-123 feat: Add login form");
  assert.deepEqual(mr.title, {
    type: "feat",
    summary: "Add login form",
    text: "ABC-123 feat: Add login form",
  });
});

test("the target is kept without root, commits and warnings", () => {
  const mr = build();
  assert.deepEqual(Object.keys(mr.target).sort(), [
    "branch",
    "files",
    "kind",
    "label",
    "refs",
    "stats",
  ]);
});

test("a short sha becomes the full hash with the commit's subject", () => {
  const e = build().testing.evidence;
  assert.deepEqual(e[1], {
    kind: "commit",
    sha: SHA_A,
    subject: "ABC-123 add login tests",
    note: "added the tests above",
  });
  assert.deepEqual(e[0], {
    kind: "test-file",
    file: "src/app.test.ts",
    note: "valid and invalid logins",
  });
});

test("the title with no key drops it and its brackets", () => {
  assert.equal(
    build({ ticket: null, titleFormat: "[{key}] {type}: {summary}" }).title.text,
    "feat: Add login form",
  );
  assert.equal(build({ ticket: null }).ticket, null);
});

test("no review, and optional sections only when the draft has them", () => {
  const bare = build({ review: null });
  assert.equal(bare.review, null);
  assert.ok(!("deployment" in bare) && !("screenshots" in bare) && !("notes" in bare.testing));
  assert.ok(!("knownIssues" in bare) && !("diagrams" in bare));
  assert.deepEqual(build({ draft: draft({ diagrams: { approach: sequence() } }) }).diagrams, {
    approach: sequence(),
  });
  const migration = draft({ deployment: "d", diagrams: { deployment: er() } });
  assert.deepEqual(build({ draft: migration }).diagrams, { deployment: er() });
  assert.equal(bare.approach, draft().approach);
  const { changes: _changes, ...noChanges } = draft();
  assert.ok(!("changes" in build({ draft: noChanges })));
  const full = build({
    draft: draft({
      deployment: "d",
      screenshots: ["s"],
      knownIssues: ["k"],
      testing: { evidence: [], notes: "n" },
    }),
  });
  assert.deepEqual(full.knownIssues, ["k"]);
  assert.equal(full.deployment, "d");
  assert.deepEqual(full.screenshots, ["s"]);
  assert.equal(full.testing.notes, "n");
});

test("the form is the script's: short for a small bare change, full otherwise", () => {
  const { changes: _changes, ...rest } = draft();
  const small = { ...rest, reviewerGuide: { start: rest.reviewerGuide.start, focus: [] } };
  const three = target({ files: target().files.slice(0, 3) });
  const short = build({ draft: small, target: three });
  assert.equal(short.form, "short");
  assert.deepEqual(validateMr(short), []);
  assert.equal(build({ target: three }).form, "full");
  const many = target({
    files: Array.from({ length: 4 }, (_, i) => ({
      path: `src/f${i}.ts`,
      status: "modified" as const,
      additions: 1,
      deletions: 0,
      binary: false,
    })),
  });
  const big = build({
    draft: { ...small, reviewerGuide: { start: [{ file: "src/f0.ts", note: "n" }], focus: [] } },
    target: many,
  });
  assert.equal(big.form, "full");
  assert.deepEqual(validateMr(big), []);
});

test("the built description passes its own schema, in every shape", () => {
  assert.deepEqual(validateMr(build()), []);
  assert.deepEqual(validateMr(build({ ticket: null, review: null })), []);
  assert.deepEqual(
    validateMr(
      build({
        draft: draft({
          deployment: "d",
          screenshots: ["s"],
          knownIssues: ["k"],
          testing: { evidence: [], notes: "n" },
        }),
      }),
    ),
    [],
  );
  const { changes: _changes, ...noChanges } = draft();
  assert.deepEqual(validateMr(build({ draft: noChanges })), []);
});
