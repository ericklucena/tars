import assert from "node:assert/strict";
import { test } from "node:test";
import { missingShellcheck, parseFileList } from "./shellcheck.ts";

test("parseFileList reads NUL-separated paths", () => {
  assert.deepEqual(parseFileList(""), []);
  assert.deepEqual(parseFileList("a.sh\0"), ["a.sh"]);
  assert.deepEqual(parseFileList("b/x.sh\0a.sh\0"), ["a.sh", "b/x.sh"]);
});

test("parseFileList keeps a path with spaces whole", () => {
  assert.deepEqual(parseFileList("my dir/run it.sh\0"), ["my dir/run it.sh"]);
});

test("a missing ShellCheck fails in CI", () => {
  assert.deepEqual(missingShellcheck(true), {
    message: "shellcheck: not installed",
    code: 2,
    stream: "stderr",
  });
});

test("a missing ShellCheck is skipped with a notice outside CI", () => {
  const skipped = missingShellcheck(false);
  assert.equal(skipped.code, 0);
  assert.equal(skipped.stream, "stdout");
  assert.match(skipped.message, /skipped/);
});
