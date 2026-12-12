import assert from "node:assert/strict";
import { test } from "node:test";
import { parseFindingRuleRef, suggestRuleRef } from "./rule-ref.ts";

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

test("suggestRuleRef reads a source path with a rule id as the reference it meant", () => {
  for (const [given, meant] of [
    ["tars:profiles/react-vite/security.md#raw-html", "react-vite/security#raw-html"],
    ["profiles/java-spring/data#query-concatenation", "java-spring/data#query-concatenation"],
    ["tars/baseline/correctness#swallowed-error", "baseline/correctness#swallowed-error"],
    ["react-vite/security.md#raw-html", "react-vite/security#raw-html"],
  ]) {
    assert.equal(suggestRuleRef(given as string), meant, given);
  }
});

test("suggestRuleRef has nothing to offer without a rule id or a readable path", () => {
  for (const given of [
    "tars:profiles/react-vite/security.md",
    "security#injection",
    "react-vite/security#raw-html",
    "profiles/React/Security#raw-html",
    "",
  ]) {
    assert.equal(suggestRuleRef(given), undefined, given);
  }
});
