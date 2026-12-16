import assert from "node:assert/strict";
import { test } from "node:test";
import { placeOf } from "./finding.ts";
import type { Finding, Location } from "./types.ts";

function finding(evidence: string, location: Partial<Location> = {}): Finding {
  return {
    id: "F1",
    severity: "major",
    area: "correctness",
    title: "t",
    detail: "d",
    location: { file: "a.ts", startLine: 2, endLine: 3, side: "new", ...location },
    evidence,
    confidence: "high",
    rule: "baseline/general",
  };
}

const text = "one\n  total = a;\n  return total;\nfour\n";

test("evidence at its lines is current; indentation and CRLF do not matter", () => {
  const f = finding("total = a;\nreturn   total;");
  const current = { state: "current", startLine: 2, endLine: 3 };
  assert.deepEqual(placeOf(f, text), current);
  assert.deepEqual(placeOf(f, text.replaceAll("\n", "\r\n")), current);
  assert.deepEqual(placeOf(finding("total … ;\n…"), text), current);
});

test("moved: the new lines keep the length", () => {
  assert.deepEqual(placeOf(finding("total = a;"), `x\ny\nz\n${text}`), {
    state: "moved",
    startLine: 5,
    endLine: 6,
  });
});

test("moved: the occurrence nearest the old line wins, and endLine stays in the file", () => {
  const f = finding("call();", { startLine: 5, endLine: 8 });
  const place = placeOf(f, "call();\na\nb\nc\nd\ne\nf\ng\nh\ncall();\n");
  assert.deepEqual(place, { state: "moved", startLine: 1, endLine: 4 });
  assert.deepEqual(placeOf(f, "a\ncall();\n"), { state: "moved", startLine: 2, endLine: 2 });
});

test("a piece wrapped over two lines is found where it starts", () => {
  assert.deepEqual(placeOf(finding("call(a, b);"), "x\ncall(a,\n  b);\n"), {
    state: "current",
    startLine: 2,
    endLine: 3,
  });
});

test("changed, missing, removed code and whole file", () => {
  assert.deepEqual(placeOf(finding("total = b;"), text), { state: "changed" });
  assert.deepEqual(placeOf(finding("total = a;"), null), { state: "missing" });
  assert.deepEqual(placeOf(finding("gone", { side: "old" }), null), { state: "removed-code" });
  const whole = finding("total = a;");
  whole.location = { file: "a.ts" };
  assert.deepEqual(placeOf(whole, text), { state: "file" });
});
