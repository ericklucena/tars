import assert from "node:assert/strict";
import { test } from "node:test";
import { bundleReport } from "./check-bundles.ts";

test("empty output means the bundles match", () => {
  assert.deepEqual(bundleReport(""), { ok: true, lines: [] });
  assert.deepEqual(bundleReport("\n"), { ok: true, lines: [] });
});

test("modified, untracked and deleted files are reported as they are", () => {
  const porcelain =
    " M extensions/tars/scripts/a.mjs\n?? extensions/tars/scripts/b.mjs\n D extensions/tars/scripts/c.mjs\n";
  assert.deepEqual(bundleReport(porcelain), {
    ok: false,
    lines: [
      " M extensions/tars/scripts/a.mjs",
      "?? extensions/tars/scripts/b.mjs",
      " D extensions/tars/scripts/c.mjs",
    ],
  });
});
