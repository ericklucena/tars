import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { removeSpecialistFiles, SPECIALIST_AREAS, specialistFile } from "./specialists.ts";

test("the specialists are the five areas but general", () => {
  assert.deepEqual(
    [...SPECIALIST_AREAS],
    ["correctness", "security", "performance", "maintainability", "tests"],
  );
  assert.equal(specialistFile("security"), "review-security.json");
});

test("only the five exact names are deleted; a missing one is fine", async () => {
  const dir = mkdtempSync(join(tmpdir(), "tars-spec-"));
  for (const f of [
    "review-security.json",
    "review-tests.json",
    "review.json",
    "review-general.json",
  ]) {
    writeFileSync(join(dir, f), "{}");
  }
  assert.deepEqual(await removeSpecialistFiles(dir), []);
  assert.deepEqual(readdirSync(dir).sort(), ["review-general.json", "review.json"]);
});

test("a file that cannot be deleted is returned, the rest are still deleted", async () => {
  const dir = mkdtempSync(join(tmpdir(), "tars-spec-"));
  mkdirSync(join(dir, "review-security.json")); // a folder: unlink fails
  writeFileSync(join(dir, "review-tests.json"), "{}");
  const left = await removeSpecialistFiles(dir);
  assert.deepEqual(left, [join(dir, "review-security.json")]);
  assert.equal(existsSync(join(dir, "review-tests.json")), false);
  chmodSync(dir, 0o755);
});
