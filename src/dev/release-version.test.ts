import assert from "node:assert/strict";
import { test } from "node:test";
import { nextVersion, setVersion } from "./release-version.ts";

test("patch, minor and major bumps", () => {
  assert.deepEqual(nextVersion("0.1.9", "patch"), { version: "0.1.10" });
  assert.deepEqual(nextVersion("0.1.9", "minor"), { version: "0.2.0" });
  assert.deepEqual(nextVersion("0.1.9", "major"), { version: "1.0.0" });
});

test("an explicit version must be higher", () => {
  assert.deepEqual(nextVersion("0.0.0", "0.1.0"), { version: "0.1.0" });
  assert.deepEqual(nextVersion("0.1.0", "1.0.0"), { version: "1.0.0" });
  assert.deepEqual(nextVersion("0.1.0", "0.1.0"), { error: "0.1.0 is not higher than 0.1.0" });
  assert.deepEqual(nextVersion("1.2.0", "1.1.9"), { error: "1.1.9 is not higher than 1.2.0" });
});

test("bad input is an error", () => {
  assert.ok("error" in nextVersion("0.1.0", "next"));
  assert.ok("error" in nextVersion("0.1.0", "1.0"));
  assert.ok("error" in nextVersion("0.1", "patch"));
});

test("setVersion changes the first version key only and keeps the rest", () => {
  const text = '{\n  "name": "x",\n  "version": "0.0.0",\n  "a": { "version": "9" }\n}\n';
  assert.equal(
    setVersion(text, "0.1.0"),
    '{\n  "name": "x",\n  "version": "0.1.0",\n  "a": { "version": "9" }\n}\n',
  );
  assert.equal(setVersion("{}", "1.0.0"), undefined);
});
