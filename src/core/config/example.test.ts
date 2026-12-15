import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DEFAULT_CONFIG } from "./types.ts";
import { validateConfig } from "./validate.ts";
import { readYaml } from "./yaml.ts";

const text = readFileSync(new URL("../../../docs/config.example.yml", import.meta.url), "utf8");

test("docs/config.example.yml is valid and holds the defaults", () => {
  const r = readYaml(text);
  assert.ok(r.ok);
  assert.deepEqual(validateConfig(r.value, r.lineOf), []);
  assert.deepEqual(r.value, DEFAULT_CONFIG);
});
