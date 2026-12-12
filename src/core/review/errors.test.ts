import assert from "node:assert/strict";
import { test } from "node:test";
import { formatProblems, pathOf, schemaProblems } from "./errors.ts";
import { validateDraft } from "./validate.ts";

const finding = () => ({
  severity: "major",
  area: "security",
  title: "t",
  detail: "d",
  location: { file: "a.ts", startLine: 1, endLine: 2, side: "new" },
  evidence: "e",
  confidence: "high",
  rule: "baseline/security#injection",
});

/** A valid draft and its one finding, to change in place. */
const good = () => {
  const f = finding();
  return { d: { level: "standard", headline: "h", dropped: 0, findings: [f] }, f };
};

const messages = (doc: unknown) => validateDraft(doc).map((p) => `${p.path}: ${p.message}`);

test("pathOf", () => {
  assert.equal(pathOf(""), "");
  assert.equal(pathOf("/findings/2/location/side"), "findings[2].location.side");
  assert.equal(pathOf("/notReviewed/0"), "notReviewed[0]");
});

test("required, additionalProperties", () => {
  const { d, f } = good();
  delete (f as Record<string, unknown>).evidence;
  (d as Record<string, unknown>).extra = 1;
  assert.deepEqual(messages(d).sort(), [
    ": unknown key: extra",
    "findings[0]: missing key: evidence",
  ]);
});

test("enum names the choices and the value", () => {
  const { d, f } = good();
  f.severity = "critical";
  assert.deepEqual(messages(d), [
    "findings[0].severity: must be one of blocker, major, minor, nit (got critical)",
  ]);
});

test("a rule that breaks the grammar", () => {
  const { d, f } = good();
  f.rule = "security#injection";
  assert.deepEqual(messages(d), [
    "findings[0].rule: not a rule reference: security#injection (use <folder>/<area>#<id>, baseline/general or project:<source id>)",
  ]);
});

test("a source path cited as a rule gets the reference it meant", () => {
  const { d, f } = good();
  f.rule = "tars:profiles/react-vite/security.md#raw-html";
  assert.deepEqual(messages(d), [
    "findings[0].rule: not a rule reference: tars:profiles/react-vite/security.md#raw… (write react-vite/security#raw-html, baseline/general or project:<source id>)",
  ]);
});

test("lines and side go together, once", () => {
  const { d, f } = good();
  delete (f.location as Record<string, unknown>).side;
  assert.deepEqual(messages(d), ["findings[0].location: startLine, endLine and side go together"]);
});

test("a project rule without ruleText names the key once", () => {
  const { d, f } = good();
  f.rule = "project:AGENTS.md";
  assert.deepEqual(messages(d), ["findings[0]: missing key: ruleText"]);
});

test("other problems keep Ajv's message; a long value is cut to 40 characters", () => {
  const { d, f } = good();
  f.title = "x".repeat(121);
  assert.match(
    messages(d)[0] ?? "",
    /^findings\[0\]\.title: must NOT have more than 120 characters/,
  );
  const { d: e, f: ef } = good();
  ef.location.file = `/${"a".repeat(80)}`;
  const [line] = messages(e);
  assert.match(line ?? "", /^findings\[0\]\.location\.file: must match pattern/);
  assert.match(line ?? "", /\(got \/a{39}…\)$/);
});

test("a wrong type", () => {
  const { d: doc } = good();
  const d = doc as Record<string, unknown>;
  d.dropped = "none";
  assert.deepEqual(messages(d), ["dropped: must be integer"]);
});

test("formatProblems: one line each and a summary", () => {
  const text = formatProblems(
    [
      { path: "findings[0].rule", message: "bad" },
      { path: "", message: "not valid JSON: x" },
    ],
    ".tars/drafts/review.json",
  );
  assert.equal(
    text,
    "draft: findings[0].rule: bad\ndraft: not valid JSON: x\nreview: 2 problems; fix .tars/drafts/review.json and run again\n",
  );
  assert.match(
    formatProblems([{ path: "a", message: "b" }], "d"),
    /review: 1 problem; fix d and run again\n$/,
  );
});

test("formatProblems caps at 20 lines", () => {
  const many = Array.from({ length: 25 }, (_, i) => ({ path: `findings[${i}]`, message: "m" }));
  const lines = formatProblems(many, "d").trimEnd().split("\n");
  assert.equal(lines.length, 22);
  assert.equal(lines[19], "draft: findings[19]: m");
  assert.equal(lines[20], "draft: … and 5 more");
  assert.equal(lines[21], "review: 25 problems; fix d and run again");
});

test("schemaProblems drops the if and keeps one problem per cause", () => {
  const out = schemaProblems([
    {
      keyword: "required",
      instancePath: "/findings/0",
      schemaPath: "",
      params: { missingProperty: "ruleText" },
    },
    {
      keyword: "if",
      instancePath: "/findings/0",
      schemaPath: "",
      params: { failingKeyword: "then" },
      message: "must match then",
    },
    {
      keyword: "required",
      instancePath: "/findings/0",
      schemaPath: "",
      params: { missingProperty: "ruleText" },
    },
  ]);
  assert.deepEqual(out, [{ path: "findings[0]", message: "missing key: ruleText" }]);
});
