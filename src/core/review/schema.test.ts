import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Ajv2020 } from "ajv/dist/2020.js";
import { SEVERITIES } from "../guidelines/rules.ts";
import { FILE_STATUSES, TARGET_KINDS } from "../target/resolve.ts";
import {
  ALIGNMENT_STATUSES,
  AREAS,
  CONFIDENCES,
  LEVELS,
  NOT_REVIEWED_REASONS,
  REVIEW_SCHEMA_VERSION,
  type Review,
} from "./types.ts";

// Test documents are edited freely by path, so they are not typed.
// biome-ignore lint/suspicious/noExplicitAny: see above
type Json = Record<string, any>;

const schema = JSON.parse(readFileSync("schemas/review.v1.json", "utf8")) as Json;
const ajv = new Ajv2020({ strict: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
const validate = ajv.compile(schema);

const vector = (name: string): Json =>
  JSON.parse(readFileSync(`src/core/review/vectors/${name}.json`, "utf8"));

const problems = (doc: unknown) =>
  validate(doc) ? [] : (validate.errors ?? []).map((e) => `${e.instancePath} ${e.message}`);

for (const name of ["full", "standard", "quick-empty", "related", "suggestion", "ticket-checked"]) {
  test(`vector ${name} validates`, () => {
    assert.deepEqual(problems(vector(name)), []);
  });
}

function rejects(label: string, change: (r: Json) => void) {
  test(`rejected: ${label}`, () => {
    const r = vector("standard");
    change(r);
    assert.notDeepEqual(problems(r), [], label);
  });
}

function accepts(label: string, change: (r: Json) => void) {
  test(`accepted: ${label}`, () => {
    const r = vector("standard");
    change(r);
    assert.deepEqual(problems(r), []);
  });
}

const f1 = (r: Json): Json => r.findings[0];

rejects("a missing top-level key", (r) => delete r.warnings);
rejects("an extra top-level key", (r) => {
  r.verdict = "approve";
});
rejects("an extra key in a finding", (r) => {
  f1(r).extra = 1;
});
rejects("severity critical", (r) => {
  f1(r).severity = "critical";
});
rejects("area style", (r) => {
  f1(r).area = "style";
});
rejects("confidence certain", (r) => {
  f1(r).confidence = "certain";
});
rejects("finding id F0", (r) => {
  f1(r).id = "F0";
});
rejects("a title with a newline", (r) => {
  f1(r).title = "one\ntwo";
});
rejects("a title of 121 characters", (r) => {
  f1(r).title = "x".repeat(121);
});
rejects("a headline with a newline", (r) => {
  r.summary.headline = "one\ntwo";
});
rejects("startLine without side", (r) => delete f1(r).location.side);
rejects("startLine without endLine", (r) => delete f1(r).location.endLine);
rejects("side both", (r) => {
  f1(r).location.side = "both";
});
rejects("startLine 0", (r) => {
  f1(r).location.startLine = 0;
});
rejects("an absolute location file", (r) => {
  f1(r).location.file = "/etc/passwd";
});
rejects("a location file with ..", (r) => {
  f1(r).location.file = "src/../x.java";
});
rejects("a location file with a backslash", (r) => {
  f1(r).location.file = "src\\x.java";
});
rejects("an empty location file", (r) => {
  f1(r).location.file = "";
});
rejects("rule without a folder", (r) => {
  f1(r).rule = "security#injection";
});
rejects("rule without an id", (r) => {
  f1(r).rule = "baseline/security";
});
rejects("rule project: with nothing after it", (r) => {
  f1(r).rule = "project:";
});
rejects("rule project: with ..", (r) => {
  f1(r).rule = "project:../x.md";
});
rejects("rule project: with an absolute path", (r) => {
  f1(r).rule = "project:/etc/x";
});
rejects("a project rule without ruleText", (r) => {
  f1(r).rule = "project:AGENTS.md";
});
rejects("oldPath on a modified file", (r) => {
  r.target.files[0].oldPath = "src/old.java";
});
rejects("a renamed file without oldPath", (r) => {
  r.target.files[0].status = "renamed";
});
rejects("ticketAlignment skipped without a reason", (r) => {
  r.ticketAlignment = { status: "skipped" };
});
rejects("ticketAlignment checked", (r) => {
  r.ticketAlignment = { status: "checked" };
});
function checked(label: string, ok: boolean, change: (a: Json) => void) {
  test(`${ok ? "accepted" : "rejected"}: ticket alignment ${label}`, () => {
    const r = vector("ticket-checked");
    change(r.ticketAlignment);
    const found = problems(r);
    if (ok) assert.deepEqual(found, []);
    else assert.notDeepEqual(found, [], label);
  });
}

checked("as in the vector", true, () => {});
checked("with no mismatches", true, (a) => {
  a.mismatches = [];
});
checked("with a ticket that has no link", true, (a) => {
  a.ticket.url = null;
});
checked("with ten mismatches", true, (a) => {
  a.mismatches = Array.from({ length: 10 }, (_, i) => ({ ...a.mismatches[0], id: `M${i + 1}` }));
});
checked("without its ticket", false, (a) => delete a.ticket);
checked("without compared", false, (a) => delete a.compared);
checked("without mismatches", false, (a) => delete a.mismatches);
checked("with an empty compared", false, (a) => {
  a.compared = [];
});
checked("with eleven compared items", false, (a) => {
  a.compared = Array.from({ length: 11 }, (_, i) => `c${i}`);
});
checked("with a repeated compared item", false, (a) => {
  a.compared = ["one", "one"];
});
checked("with a compared item of two lines", false, (a) => {
  a.compared = ["one\ntwo"];
});
checked("with a compared item of 301 characters", false, (a) => {
  a.compared = ["x".repeat(301)];
});
checked("with eleven mismatches", false, (a) => {
  a.mismatches = Array.from({ length: 11 }, (_, i) => ({ ...a.mismatches[0], id: `M${i + 1}` }));
});
checked("with a kind that does not exist", false, (a) => {
  a.mismatches[0].kind = "other";
});
checked("with a mismatch id that is not M<n>", false, (a) => {
  a.mismatches[0].id = "F1";
});
checked("with a mismatch without its id", false, (a) => delete a.mismatches[0].id);
checked("with an empty title", false, (a) => {
  a.mismatches[0].title = "";
});
checked("with a title over 120 characters", false, (a) => {
  a.mismatches[0].title = "x".repeat(121);
});
checked("with a detail over 1000 characters", false, (a) => {
  a.mismatches[0].detail = "x".repeat(1001);
});
checked("with a location that has one line only", false, (a) => {
  a.mismatches[0].location = { file: "a.ts", startLine: 1 };
});
checked("with a ticket link that is not http", false, (a) => {
  a.ticket.url = "ftp://x";
});
checked("with a ticket summary over 300 characters", false, (a) => {
  a.ticket.summary = "x".repeat(301);
});
checked("with an unknown ticket key", false, (a) => {
  a.ticket.extra = 1;
});
rejects("compared on a not-run alignment", (r) => {
  r.ticketAlignment = { status: "not-run", compared: ["one"] };
});
rejects("a ticket on a skipped alignment", (r) => {
  r.ticketAlignment = {
    status: "skipped",
    reason: "r",
    ticket: { key: "A-1", url: null, summary: "" },
  };
});
rejects("mismatches on a skipped alignment", (r) => {
  r.ticketAlignment = { status: "skipped", reason: "r", mismatches: [] };
});
rejects("schemaVersion 2.0", (r) => {
  r.schemaVersion = "2.0";
});
rejects("createdAt without an offset", (r) => {
  r.createdAt = "2026-12-10T14:30:05";
});
rejects("a sha of 39 characters", (r) => {
  r.target.refs.baseSha = "1".repeat(39);
});
rejects("an upper-case sha", (r) => {
  r.target.refs.baseSha = "A".repeat(40);
});
rejects("tool.name other", (r) => {
  r.tool.name = "other";
});
rejects("a negative count", (r) => {
  r.summary.counts.nit = -1;
});
rejects("a stack listed twice", (r) => {
  r.context.stacks = ["java", "java"];
});
rejects("a notReviewed reason outside the list", (r) => {
  r.coverage.notReviewed = [{ path: "a.txt", reason: "boring" }];
});
rejects("reviewer general", (r) => {
  f1(r).reviewer = "general";
});

const rel = (over: Json = {}): Json => ({
  file: "src/other/Caller.java",
  startLine: 3,
  endLine: 4,
  evidence: "caller.run();",
  ...over,
});

accepts("a related place with lines, and one without", (r) => {
  f1(r).related = [rel(), { file: "src/other/Caller.java", evidence: "caller.run();" }];
});
accepts("five related places", (r) => {
  f1(r).related = [rel(), rel(), rel(), rel(), rel()];
});
rejects("six related places", (r) => {
  f1(r).related = [rel(), rel(), rel(), rel(), rel(), rel()];
});
rejects("a related place with startLine only", (r) => {
  f1(r).related = [rel({ endLine: undefined })];
});
rejects("a related place with endLine only", (r) => {
  f1(r).related = [rel({ startLine: undefined })];
});
rejects("a related place with a side", (r) => {
  f1(r).related = [rel({ side: "new" })];
});
rejects("a related place without evidence", (r) => {
  f1(r).related = [rel({ evidence: undefined })];
});
rejects("a related place with an absolute file", (r) => {
  f1(r).related = [rel({ file: "/etc/passwd" })];
});
rejects("related that is not a list", (r) => {
  f1(r).related = rel();
});

accepts("a suggestion with code and original", (r) => {
  f1(r).suggestion = { text: "s", code: "c", original: "o" };
});
accepts("an empty original", (r) => {
  f1(r).suggestion = { text: "s", code: "", original: "" };
});
rejects("an original without code", (r) => {
  f1(r).suggestion = { text: "s", original: "o" };
});
rejects("an original of 4001 characters", (r) => {
  f1(r).suggestion = { text: "s", code: "c", original: "x".repeat(4001) };
});
accepts("an original of 4000 characters", (r) => {
  f1(r).suggestion = { text: "s", code: "c", original: "x".repeat(4000) };
});
accepts("a 1.1 review with a suggestion and no original", (r) => {
  r.schemaVersion = "1.1";
  f1(r).suggestion = { text: "s", code: "c" };
});

accepts("schemaVersion 1.3", (r) => {
  r.schemaVersion = "1.3";
});
accepts("a SHA-256 hash", (r) => {
  r.target.refs.baseSha = "a".repeat(64);
});
accepts("createdAt with Z", (r) => {
  r.createdAt = "2026-12-10T14:30:05Z";
});
accepts("a finding about a whole file", (r) => {
  f1(r).location = { file: "src/main/java/app/UserRepo.java" };
});
accepts("a project rule with ruleText", (r) => {
  f1(r).rule = "project:docs/a b.md";
  f1(r).ruleText = "No raw SQL.";
});
accepts("no findings", (r) => {
  r.findings = [];
  r.summary.counts = { blocker: 0, major: 0, minor: 0, nit: 0 };
});

function enumOf(node: Json | undefined): string[] {
  assert.ok(node?.enum, "enum expected");
  return node.enum;
}

test("the schema's enums equal the lists in code", () => {
  const props = schema.properties;
  const defs = schema.$defs;
  assert.deepEqual(enumOf(props.level), [...LEVELS]);
  assert.deepEqual(enumOf(props.target.properties.kind), [...TARGET_KINDS]);
  assert.deepEqual(enumOf(defs.changedFile.properties.status), [...FILE_STATUSES]);
  assert.deepEqual(enumOf(defs.severity), [...SEVERITIES]);
  assert.deepEqual(enumOf(defs.finding.properties.area), [...AREAS]);
  assert.deepEqual(enumOf(defs.finding.properties.confidence), [...CONFIDENCES]);
  assert.deepEqual(
    enumOf(defs.finding.properties.reviewer),
    AREAS.filter((a) => a !== "general"),
  );
  assert.deepEqual(enumOf(props.coverage.properties.notReviewed.items.properties.reason), [
    ...NOT_REVIEWED_REASONS,
  ]);
  assert.deepEqual(enumOf(props.ticketAlignment.properties.status), [...ALIGNMENT_STATUSES]);
  assert.deepEqual(Object.keys(props.summary.properties.counts.properties), [...SEVERITIES]);
});

test("the schema carries the version of the code", () => {
  assert.equal(schema["x-schemaVersion"], REVIEW_SCHEMA_VERSION);
});

test("a typed review validates, so the types and the schema agree", () => {
  const sample: Review = {
    schemaVersion: REVIEW_SCHEMA_VERSION,
    tool: { name: "tars", version: "0.3.0" },
    createdAt: "2026-12-10T14:30:05Z",
    level: "deep",
    target: {
      kind: "range",
      label: "a..b",
      branch: null,
      refs: {
        base: "a",
        head: "b",
        baseSha: "1".repeat(40),
        startSha: null,
        headSha: "2".repeat(40),
      },
      files: [
        {
          path: "b.ts",
          oldPath: "a.ts",
          status: "renamed",
          additions: 1,
          deletions: 1,
          binary: false,
        },
      ],
      stats: { files: 1, additions: 1, deletions: 1 },
    },
    context: {
      stacks: ["x"],
      sources: [{ layer: "project", id: "AGENTS.md", kind: "agents" }],
    },
    summary: { headline: "One thing.", counts: { blocker: 0, major: 1, minor: 0, nit: 0 } },
    findings: [
      {
        id: "F1",
        severity: "major",
        area: "tests",
        title: "t",
        detail: "d",
        location: { file: "b.ts", startLine: 1, endLine: 2, side: "old" },
        evidence: "e",
        suggestion: { text: "s", code: "c" },
        confidence: "low",
        rule: "project:AGENTS.md",
        ruleText: "Test it.",
        reviewer: "tests",
        related: [
          { file: "caller.ts", startLine: 3, endLine: 4, evidence: "run();" },
          { file: "other.ts", evidence: "x" },
        ],
      },
    ],
    verification: { ran: true, dropped: 0 },
    coverage: { notReviewed: [{ path: "c.bin", reason: "binary", detail: "x" }] },
    ticketAlignment: { status: "skipped", reason: "none" },
    warnings: ["w"],
  };
  assert.deepEqual(problems(sample), []);
});
