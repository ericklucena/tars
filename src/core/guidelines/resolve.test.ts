import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { DEFAULT_CONFIG } from "../config/types.ts";
import { resolveGuidelines } from "./resolve.ts";

async function dir(files: Record<string, string>): Promise<string> {
  const root = await realpath(await mkdtemp(join(tmpdir(), "tars-res-")));
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), text);
  }
  return root;
}

const stack = (name: string) => ({ name, markers: [] });

test("layers run project, stack, baseline; stacks sorted, files sorted", async () => {
  const root = await dir({ "AGENTS.md": "a" });
  const profilesDir = await dir({
    "zeta/rules.md": "z",
    "alpha/b.md": "b",
    "alpha/a.md": "a",
    "alpha/profile.json": "{}",
    "baseline/general.md": "g",
    "baseline/more/x.md": "x",
  });
  const r = await resolveGuidelines({
    root,
    config: DEFAULT_CONFIG,
    stacks: [stack("zeta"), stack("alpha")],
    profilesDir,
  });
  assert.deepEqual(
    r.layers.map((l) => l.layer),
    ["project", "stack", "baseline"],
  );
  assert.deepEqual(
    r.layers[0]?.sources.map((s) => s.id),
    ["AGENTS.md"],
  );
  assert.deepEqual(
    r.layers[1]?.sources.map((s) => [s.id, s.profile]),
    [
      ["tars:profiles/alpha/a.md", "alpha"],
      ["tars:profiles/alpha/b.md", "alpha"],
      ["tars:profiles/zeta/rules.md", "zeta"],
    ],
  );
  assert.deepEqual(
    r.layers[2]?.sources.map((s) => s.id),
    ["tars:profiles/baseline/general.md", "tars:profiles/baseline/more/x.md"],
  );
  assert.equal(r.layers[2]?.sources[0]?.path, join(profilesDir, "baseline", "general.md"));
  assert.equal(r.layers[2]?.sources[0]?.bytes, 1);
});

test("no baseline folder and stacks without markdown: empty layers, no warnings", async () => {
  const root = await dir({});
  const profilesDir = await dir({ "alpha/profile.json": "{}" });
  const r = await resolveGuidelines({
    root,
    config: DEFAULT_CONFIG,
    stacks: [stack("alpha")],
    profilesDir,
  });
  assert.deepEqual(
    r.layers.map((l) => l.sources),
    [[], [], []],
  );
  assert.deepEqual(r.warnings, []);
});

test("guidelines.extra comes from the config; warnings come through", async () => {
  const root = await dir({ "n.md": "n" });
  const config = { ...DEFAULT_CONFIG, guidelines: { extra: ["n.md", "missing.md"] } };
  const r = await resolveGuidelines({ root, config, stacks: [], profilesDir: await dir({}) });
  assert.deepEqual(
    r.layers[0]?.sources.map((s) => s.id),
    ["n.md"],
  );
  assert.deepEqual(r.warnings, ["guidelines.extra: not found: missing.md"]);
});
