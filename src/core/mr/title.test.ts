import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTitle } from "./title.ts";

const DEFAULT = "{key} {type}: {summary}";
const parts = { key: "ABC-123", type: "feat" as const, summary: "Add login" };
const none = { ...parts, key: null };

test("the default format with a key", () => {
  assert.equal(buildTitle(DEFAULT, parts), "ABC-123 feat: Add login");
});

test("the default format without a key", () => {
  assert.equal(buildTitle(DEFAULT, none), "feat: Add login");
});

test("brackets and parentheses around a missing key go with it", () => {
  assert.equal(buildTitle("[{key}] {type}: {summary}", none), "feat: Add login");
  assert.equal(buildTitle("{type}({key}): {summary}", none), "feat: Add login");
  assert.equal(buildTitle("[ {key} ] {type}: {summary}", none), "feat: Add login");
  assert.equal(buildTitle("[{key}] {type}: {summary}", parts), "[ABC-123] feat: Add login");
  assert.equal(buildTitle("{type}({key}): {summary}", parts), "feat(ABC-123): Add login");
});

test("separators left behind a missing key are trimmed", () => {
  assert.equal(buildTitle("{key} | {type}: {summary}", none), "feat: Add login");
  assert.equal(buildTitle("{key} - {summary}", none), "Add login");
  assert.equal(buildTitle("{summary} ({key})", none), "Add login");
});

test("a format with no {key} is unchanged by a key or its absence", () => {
  assert.equal(buildTitle("{type}: {summary}", parts), "feat: Add login");
  assert.equal(buildTitle("{type}: {summary}", none), "feat: Add login");
});

test("a placeholder inside the summary is not substituted again", () => {
  const t = buildTitle(DEFAULT, { ...parts, summary: "keep {type} and {key}" });
  assert.equal(t, "ABC-123 feat: keep {type} and {key}");
});

test("a summary is never cleaned: empty pairs, runs of spaces and edge characters stay", () => {
  assert.equal(
    buildTitle(DEFAULT, { ...none, summary: "Fix foo()  and []" }),
    "feat: Fix foo()  and []",
  );
  assert.equal(buildTitle(DEFAULT, { ...none, summary: "- dash" }), "feat: - dash");
});

test("a placeholder that is used twice is replaced twice", () => {
  assert.equal(buildTitle("{type} {type} {summary}", parts), "feat feat Add login");
});
