import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { junieArgs, marketplaceId, writeExtensionsFile } from "./junie.ts";

test("marketplaceId is the id Junie gave the author's local marketplace", () => {
  assert.equal(marketplaceId("/Users/erick/projects/tars"), "local-tars-41318029f0");
});

test("writeExtensionsFile installs tars from the local marketplace", async () => {
  const project = mkdtempSync(join(tmpdir(), "tars-ext-"));
  await writeExtensionsFile(project, "/Users/erick/projects/tars");
  assert.deepEqual(JSON.parse(readFileSync(join(project, ".junie", "extensions.json"), "utf8")), {
    "local-tars-41318029f0": {
      extensions: ["tars"],
      source: { type: "local", path: "/Users/erick/projects/tars" },
    },
  });
  assert.equal(readFileSync(join(project, ".git", "info", "exclude"), "utf8"), ".junie/\n");
});

test("junieArgs, with and without effort", () => {
  const base = { project: "/p", model: "m", task: "Use the tars-code-review skill: quick branch" };
  assert.deepEqual(junieArgs(base), [
    "--trust-project",
    "--skip-update-check",
    "--project",
    "/p",
    "--model",
    "m",
    "--output-format",
    "text",
    "Use the tars-code-review skill: quick branch",
  ]);
  const without = junieArgs(base);
  const withEffort = junieArgs({ ...base, effort: "low" });
  assert.deepEqual(withEffort, [...without.slice(0, 6), "--effort", "low", ...without.slice(6)]);
});
