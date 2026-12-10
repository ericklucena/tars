import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_CONFIG, type TarsConfig } from "../config/types.ts";
import { loadProfiles } from "./profiles.ts";
import { resolveStacks } from "./resolve.ts";

const profiles = await loadProfiles("extensions/tars/profiles");
const withStacks = (stacks: TarsConfig["stacks"]): TarsConfig => ({ ...DEFAULT_CONFIG, stacks });

test("auto detects", async () => {
  const r = await resolveStacks("evals/repos/mixed", withStacks("auto"), profiles);
  assert.equal(r.source, "detected");
  assert.deepEqual(
    r.stacks.map((s) => s.name),
    ["java", "java-spring", "react-vite"],
  );
});

test("a list is taken as given, with no search", async () => {
  const r = await resolveStacks("evals/repos/mixed", withStacks(["react-vite"]), profiles);
  assert.deepEqual(r, { source: "config", stacks: [{ name: "react-vite", markers: [] }] });
});
