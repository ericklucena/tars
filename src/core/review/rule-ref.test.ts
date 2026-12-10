import assert from "node:assert/strict";
import { test } from "node:test";
import { parseFindingRuleRef } from "./rule-ref.ts";

test("bundled rule references pass through", () => {
  assert.deepEqual(parseFindingRuleRef("baseline/security#injection"), {
    kind: "profile",
    folder: "baseline",
    area: "security",
    id: "injection",
  });
  assert.deepEqual(parseFindingRuleRef("baseline/general"), {
    kind: "profile",
    folder: "baseline",
    area: "general",
  });
});

test("project references name a source", () => {
  for (const id of ["AGENTS.md", ".claude/rules/api.md", "docs/a b.md"]) {
    assert.deepEqual(parseFindingRuleRef(`project:${id}`), { kind: "project", sourceId: id });
  }
});

test("bad references are refused", () => {
  for (const ref of [
    "project:",
    "project:/etc/x",
    "project:a/../b",
    "project:..",
    "project:a\nb",
    "other:AGENTS.md",
    "baseline/security",
    "security#injection",
    "",
  ]) {
    assert.equal(parseFindingRuleRef(ref), undefined, JSON.stringify(ref));
  }
});
