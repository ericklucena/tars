import assert from "node:assert/strict";
import { test } from "node:test";
import { targetOptions } from "./options.ts";

test("no option: no kind", () => {
  assert.deepEqual(targetOptions({}), { kind: undefined, range: undefined, base: undefined });
});

test("one kind is picked, with its range or base", () => {
  assert.equal((targetOptions({ worktree: true }) as { kind: string }).kind, "worktree");
  assert.deepEqual(targetOptions({ range: "a..b" }), {
    kind: "range",
    range: "a..b",
    base: undefined,
  });
  assert.deepEqual(targetOptions({ branch: true, base: "dev" }), {
    kind: "branch",
    range: undefined,
    base: "dev",
  });
  assert.deepEqual(targetOptions({ base: "dev" }), {
    kind: undefined,
    range: undefined,
    base: "dev",
  });
});

test("two kinds are refused", () => {
  assert.deepEqual(targetOptions({ worktree: true, branch: true }), {
    error: "choose one of --worktree, --branch, --range",
  });
  assert.ok("error" in targetOptions({ branch: true, range: "a" }));
});

test("--base with --worktree or --range is refused", () => {
  for (const v of [
    { worktree: true, base: "x" },
    { range: "a..b", base: "x" },
  ]) {
    assert.deepEqual(targetOptions(v), {
      error: "--base cannot be used with --worktree or --range",
    });
  }
});
