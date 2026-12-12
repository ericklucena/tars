import assert from "node:assert/strict";
import { test } from "node:test";
import { findKeys, ticketOf, ticketUrl } from "./ticket.ts";

const tracker = { type: "jira" as const, keyPattern: "[A-Z][A-Z0-9]+-\\d+" };
const branch = (
  name: string | null,
  commits: string[] = [],
  kind: "branch" | "worktree" | "range" = "branch",
) => ({
  kind,
  branch: name,
  commits: commits.map((subject, i) => ({ sha: String(i), subject })),
});

test("a key at the start of the branch or of a / part", () => {
  for (const name of ["ABC-123-login", "feature/ABC-123-login", "alice/fix/ABC-123"]) {
    const t = ticketOf(branch(name), tracker);
    assert.equal(t?.key, "ABC-123", name);
    assert.equal(t?.from, "branch", name);
  }
});

test("no key from a branch: wrong case, mid-part, or touching letters and digits", () => {
  for (const name of ["feature/abc-123", "fix-UTF-8-bug", "ABC-123x", "xABC-123", "main"]) {
    assert.equal(ticketOf(branch(name), tracker), null, name);
  }
});

test("keys only in commits: the oldest first, duplicates once", () => {
  const t = ticketOf(branch("feature/x", ["ABC-1 add", "feat(ABC-2): x", "ABC-1 again"]), tracker);
  assert.deepEqual(t, { key: "ABC-1", url: null, from: "commit", others: ["ABC-2"] });
});

test("the branch wins; commit keys are the others, and the branch key is not repeated", () => {
  const t = ticketOf(branch("ABC-5-x", ["ABC-9 a", "ABC-5 b"]), tracker);
  assert.equal(t?.key, "ABC-5");
  assert.equal(t?.from, "branch");
  assert.deepEqual(t?.others, ["ABC-9"]);
});

test("a range ignores the current branch", () => {
  assert.equal(ticketOf(branch("ABC-1-x", [], "range"), tracker), null);
  assert.equal(ticketOf(branch("ABC-1-x", ["ABC-2 y"], "range"), tracker)?.key, "ABC-2");
});

test("a worktree reads the branch only; a detached HEAD has no branch", () => {
  assert.equal(ticketOf(branch("ABC-1-x", [], "worktree"), tracker)?.key, "ABC-1");
  assert.equal(ticketOf(branch(null, [], "worktree"), tracker), null);
  assert.equal(ticketOf(branch(null, ["ABC-3 z"]), tracker)?.from, "commit");
});

test("nothing found: null", () => {
  assert.equal(ticketOf(branch("feature/x", []), tracker), null);
  assert.equal(ticketOf(branch("feature/x", ["fix a bug", ""]), tracker), null);
});

test("a custom pattern, one anchored with ^, and one that matches empty text", () => {
  assert.equal(findKeys("feature/PROJ-42-x", "PROJ-\\d+", true)[0], "PROJ-42");
  assert.deepEqual(findKeys("ABC-1 and ABC-2", "^[A-Z]+-\\d+", false), ["ABC-1"]);
  assert.deepEqual(findKeys("anything", "x*", false), []);
  assert.deepEqual(findKeys("", "[A-Z]+-\\d+", true), []);
});

test("keys in brackets, parentheses and after a colon are bounded", () => {
  assert.deepEqual(findKeys("[ABC-1] fix (ABC-2): done ABC-3.", tracker.keyPattern, false), [
    "ABC-1",
    "ABC-2",
    "ABC-3",
  ]);
});

test("ticketUrl: trailing slashes, no base URL, and encoding", () => {
  const url = (baseUrl: string | undefined, key: string) => ticketUrl({ ...tracker, baseUrl }, key);
  assert.equal(url("https://j.test", "A-1"), "https://j.test/browse/A-1");
  assert.equal(url("https://j.test///", "A-1"), "https://j.test/browse/A-1");
  assert.equal(url(undefined, "A-1"), null);
  assert.equal(url("", "A-1"), null);
  assert.equal(url("https://j.test", "A B#1"), "https://j.test/browse/A%20B%231");
});

test("ticketOf builds the link from the tracker", () => {
  const t = ticketOf(branch("ABC-1-x"), { ...tracker, baseUrl: "https://j.test/" });
  assert.equal(t?.url, "https://j.test/browse/ABC-1");
});
