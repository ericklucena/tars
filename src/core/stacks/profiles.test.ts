import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadProfiles, ProfileError } from "./profiles.ts";

const GOOD = { name: "alpha", description: "A", detect: [{ file: "a.txt" }] };

async function dirWith(files: Record<string, string | null>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "tars-prof-"));
  for (const [name, text] of Object.entries(files)) {
    await mkdir(join(dir, name), { recursive: true });
    if (text !== null) await writeFile(join(dir, name, "profile.json"), text);
  }
  return dir;
}

async function problem(files: Record<string, string | null>): Promise<string> {
  const dir = await dirWith(files);
  try {
    await loadProfiles(dir);
  } catch (e) {
    assert.ok(e instanceof ProfileError);
    return e.message;
  }
  throw new Error("expected a ProfileError");
}

test("the bundled profiles load and validate", async () => {
  const profiles = await loadProfiles("extensions/tars/profiles");
  assert.deepEqual(
    profiles.map((p) => p.name),
    ["java", "java-jersey", "java-spring", "react-vite"],
  );
});

test("profiles come back sorted by name", async () => {
  const dir = await dirWith({
    b: JSON.stringify({ ...GOOD, name: "b" }),
    a: JSON.stringify({ ...GOOD, name: "a" }),
  });
  assert.deepEqual(
    (await loadProfiles(dir)).map((p) => p.name),
    ["a", "b"],
  );
});

test("a folder without profile.json", async () => {
  assert.equal(await problem({ alpha: null }), "invalid profile alpha: profile.json not found");
});

test("invalid JSON", async () => {
  assert.match(await problem({ alpha: "{" }), /^invalid profile alpha: not valid JSON: /);
});

test("schema violations", async () => {
  const bad = (patch: object) => problem({ alpha: JSON.stringify({ ...GOOD, ...patch }) });
  assert.match(await bad({ extra: 1 }), /^invalid profile alpha: .*extra/);
  assert.match(await bad({ detect: [] }), /^invalid profile alpha: \/detect: /);
  assert.match(
    await bad({ detect: [{ file: "a/b" }] }),
    /^invalid profile alpha: \/detect\/0\/file: /,
  );
});

test("name must equal the folder", async () => {
  assert.equal(
    await problem({ beta: JSON.stringify(GOOD) }),
    'invalid profile beta: name "alpha" differs from its folder',
  );
});

test("a bad regular expression names the profile and the marker file", async () => {
  const bad = { ...GOOD, detect: [{ file: "a.txt", contains: ["["] }] };
  assert.match(
    await problem({ alpha: JSON.stringify(bad) }),
    /^invalid profile alpha: a\.txt: not a valid regular expression: /,
  );
});

test("a missing profiles folder", async () => {
  await assert.rejects(loadProfiles("/nonexistent/tars"), ProfileError);
});

test("the reserved baseline folder is not a profile", async () => {
  const dir = await dirWith({ alpha: JSON.stringify(GOOD), baseline: null });
  assert.deepEqual(
    (await loadProfiles(dir)).map((p) => p.name),
    ["alpha"],
  );
});
