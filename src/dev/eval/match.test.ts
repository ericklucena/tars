import assert from "node:assert/strict";
import { test } from "node:test";
import { entry, evalCase, finding, review } from "./fixtures.ts";
import { matchRun } from "./match.ts";

const F = "src/A.java";
const ids = (list: { id: string }[]) => list.map((f) => f.id);
const pairs = (list: { entry: { id: string }; finding: { id: string } }[]) =>
  list.map((p) => `${p.entry.id}=${p.finding.id}`);

test("an exact match", () => {
  const m = matchRun(
    evalCase([entry("E1", "blocker", F, 10, 12)]),
    review([finding("F1", "blocker", F, 10, 12)]),
  );
  assert.deepEqual(pairs(m.matched), ["E1=F1"]);
  assert.deepEqual(m.falsePositives, []);
});

test("lines within the slack match; four lines away do not", () => {
  const c = evalCase([entry("E1", "major", F, 10, 12)]);
  assert.deepEqual(pairs(matchRun(c, review([finding("F1", "major", F, 15)])).matched), ["E1=F1"]);
  assert.deepEqual(pairs(matchRun(c, review([finding("F1", "major", F, 7)])).matched), ["E1=F1"]);
  const far = matchRun(c, review([finding("F1", "major", F, 16)]));
  assert.deepEqual(far.matched, []);
  assert.deepEqual(ids(far.falsePositives), ["F1"]);
});

test("another file, another side and a whole-file finding do not match", () => {
  const c = evalCase([entry("E1", "major", F, 10)]);
  const other = finding("F1", "major", "src/B.java", 10);
  const old = finding("F2", "major", F, 10);
  old.location.side = "old";
  const whole = finding("F3", "major", F, undefined);
  const m = matchRun(c, review([other, old, whole]));
  assert.deepEqual(m.matched, []);
  assert.deepEqual(ids(m.falsePositives), ["F1", "F2", "F3"]);
});

test("an old-side seed matches an old-side finding", () => {
  const c = evalCase([entry("E1", "major", F, 31, 36, { side: "old" })]);
  const f = finding("F1", "major", F, 33);
  f.location.side = "old";
  assert.deepEqual(pairs(matchRun(c, review([f])).matched), ["E1=F1"]);
});

test("severity one step off matches, two steps does not", () => {
  const c = evalCase([entry("E1", "major", F, 10)]);
  assert.equal(matchRun(c, review([finding("F1", "blocker", F, 10)])).matched.length, 1);
  assert.equal(matchRun(c, review([finding("F1", "minor", F, 10)])).matched.length, 1);
  const two = matchRun(c, review([finding("F1", "nit", F, 10)]));
  assert.equal(two.matched.length, 0);
  assert.equal(two.falsePositives.length, 1);
});

test("a second finding on a taken seed is a duplicate, not a false positive", () => {
  const c = evalCase([entry("E1", "major", F, 10)]);
  const m = matchRun(c, review([finding("F1", "major", F, 10), finding("F2", "major", F, 11)]));
  assert.deepEqual(pairs(m.matched), ["E1=F1"]);
  assert.deepEqual(ids(m.duplicates), ["F2"]);
  assert.deepEqual(m.falsePositives, []);
});

test("a finding on an acceptable entry is neither a match nor a false positive", () => {
  const c = evalCase([entry("E1", "major", F, 10)], [entry("A1", undefined, F, 30)]);
  const m = matchRun(c, review([finding("F1", "nit", F, 30)]));
  assert.deepEqual(m.matched, []);
  assert.deepEqual(pairs(m.acceptable), ["A1=F1"]);
  assert.deepEqual(m.falsePositives, []);
});

test("a seed takes the finding with the larger overlap; the other finding is a duplicate", () => {
  const c = evalCase([entry("E1", "major", F, 10, 12)]);
  const m = matchRun(c, review([finding("F1", "major", F, 12), finding("F2", "major", F, 10, 12)]));
  assert.deepEqual(pairs(m.matched), ["E1=F2"]);
  assert.deepEqual(ids(m.duplicates), ["F1"]);
});

test("a finding near two seeds goes to the larger overlap and the other seed takes another", () => {
  const c = evalCase([entry("E1", "major", F, 10, 12), entry("E2", "major", F, 14, 20)]);
  const m = matchRun(
    c,
    review([finding("F1", "major", F, 12, 16), finding("F2", "major", F, 14, 20)]),
  );
  assert.deepEqual(pairs(m.matched), ["E1=F1", "E2=F2"]);
  assert.deepEqual(m.falsePositives, []);
});

test("the order of the findings does not change the assignment", () => {
  const c = evalCase([entry("E1", "major", F, 10, 12), entry("E2", "major", F, 14, 20)]);
  const fs = [
    finding("F1", "major", F, 12, 16),
    finding("F2", "major", F, 12),
    finding("F3", "major", F, 40),
  ];
  const a = matchRun(c, review(fs));
  const b = matchRun(c, review([...fs].reverse()));
  assert.deepEqual(pairs(a.matched), pairs(b.matched));
  assert.deepEqual(ids(a.falsePositives), ids(b.falsePositives));
});

test("an empty review matches nothing", () => {
  const m = matchRun(evalCase([entry("E1", "major", F, 10)]), review([]));
  assert.deepEqual([m.matched, m.acceptable, m.duplicates, m.falsePositives], [[], [], [], []]);
});
