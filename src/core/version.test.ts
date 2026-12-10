import assert from "node:assert/strict";
import { test } from "node:test";
import { formatVersion } from "./version.ts";

test("prints compact JSON with exactly name and version", () => {
  const out = formatVersion({ name: "tars", version: "1.2.3" });
  assert.deepEqual(JSON.parse(out), { name: "tars", version: "1.2.3" });
});

test("ends in a single newline", () => {
  const out = formatVersion({ name: "tars", version: "1.2.3" });
  assert.ok(out.endsWith("}\n"));
  assert.ok(!out.endsWith("\n\n"));
});

test("passes a prerelease version through unchanged", () => {
  const out = formatVersion({ name: "tars", version: "1.0.0-rc.1" });
  assert.equal(JSON.parse(out).version, "1.0.0-rc.1");
});
