import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, realpath, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { projectSources } from "./project.ts";

async function repo(files: Record<string, string>): Promise<string> {
  const root = await realpath(await mkdtemp(join(tmpdir(), "tars-gl-")));
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), text);
  }
  return root;
}

const ids = async (root: string, extra: string[] = []) =>
  (await projectSources(root, extra)).sources.map((s) => s.id);

test("nothing present: no sources, no warnings", async () => {
  const r = await projectSources(await repo({}), []);
  assert.deepEqual(r, { sources: [], warnings: [] });
});

test("every kind, in precedence order", async () => {
  const root = await repo({
    "README.md": "r",
    "CONTRIBUTING.md": "c",
    "CLAUDE.md": "claude",
    ".claude/CLAUDE.md": "claude2",
    ".claude/AGENTS.md": "claude3",
    ".claude/rules/b.md": "rule",
    ".claude/rules/sub/a.md": "rule",
    "AGENTS.md": "agents",
    ".junie/AGENTS.md": "junie",
    ".junie/playbook.md": "pb",
    ".junie/rules/r1.md": "r1",
    ".junie/rules/deep/r2.md": "not read: junie rules are not recursive",
    ".junie/guidelines.md": "g",
    ".junie/guidelines/x.md": "x",
    "docs/a.md": "docs are not read",
    "CLAUDE.local.md": "personal",
    "pkg/AGENTS.md": "subfolder",
    ".tars/guidelines/z.md": "z",
    ".tars/guidelines/a/b.md": "ab",
    "notes/extra.md": "e",
  });
  assert.deepEqual(await ids(root, ["notes/extra.md"]), [
    ".tars/guidelines/a/b.md",
    ".tars/guidelines/z.md",
    "notes/extra.md",
    ".junie/AGENTS.md",
    "AGENTS.md",
    ".junie/playbook.md",
    ".junie/rules/r1.md",
    ".junie/guidelines.md",
    ".junie/guidelines/x.md",
    "CLAUDE.md",
    ".claude/CLAUDE.md",
    ".claude/AGENTS.md",
    ".claude/rules/b.md",
    ".claude/rules/sub/a.md",
    "CONTRIBUTING.md",
    "README.md",
  ]);
});

test("kinds, bytes and absolute paths are recorded", async () => {
  const root = await repo({ "AGENTS.md": "12345", "README.md": "1" });
  const { sources } = await projectSources(root, []);
  assert.deepEqual(sources, [
    { layer: "project", id: "AGENTS.md", path: join(root, "AGENTS.md"), bytes: 5, kind: "agents" },
    { layer: "project", id: "README.md", path: join(root, "README.md"), bytes: 1, kind: "readme" },
  ]);
});

test("CLAUDE.md that only imports AGENTS.md lists AGENTS.md once, at its own place", async () => {
  const root = await repo({ "CLAUDE.md": "@AGENTS.md\n", "AGENTS.md": "a" });
  const r = await projectSources(root, []);
  assert.deepEqual(
    r.sources.map((s) => [s.id, s.kind]),
    [
      ["AGENTS.md", "agents"],
      ["CLAUDE.md", "claude"],
    ],
  );
  assert.deepEqual(r.warnings, []);
});

test("an imported file that is not otherwise a source is an import", async () => {
  const root = await repo({ "CLAUDE.md": "See @docs/style.md", "docs/style.md": "s" });
  const r = await projectSources(root, []);
  assert.deepEqual(
    r.sources.map((s) => [s.id, s.kind]),
    [
      ["CLAUDE.md", "claude"],
      ["docs/style.md", "import"],
    ],
  );
});

test("imports: 4 hops are followed, the 5th is a warning", async () => {
  const root = await repo({
    "CLAUDE.md": "@h1.md",
    "h1.md": "@h2.md",
    "h2.md": "@h3.md",
    "h3.md": "@h4.md",
    "h4.md": "@h5.md",
    "h5.md": "end",
  });
  const r = await projectSources(root, []);
  assert.deepEqual(
    r.sources.map((s) => s.id),
    ["CLAUDE.md", "h1.md", "h2.md", "h3.md", "h4.md"],
  );
  assert.deepEqual(r.warnings, ["h4.md: import deeper than 4 hops: h5.md"]);
});

test("import problems are warnings: missing, outside the project, home", async () => {
  const root = await repo({ "CLAUDE.md": "@nope.md @../outside.md @~/x.md" });
  const r = await projectSources(root, []);
  assert.deepEqual(r.warnings, [
    "CLAUDE.md: import not found: nope.md",
    "CLAUDE.md: import outside the project: ../outside.md",
    "CLAUDE.md: import outside the project: ~/x.md",
  ]);
});

test("an import cycle does not loop", async () => {
  const root = await repo({ "CLAUDE.md": "@a.md", "a.md": "@b.md", "b.md": "@a.md" });
  assert.deepEqual(await ids(root), ["CLAUDE.md", "a.md", "b.md"]);
});

test("guidelines.extra: file, folder, and the problems", async () => {
  const root = await repo({ "x/one.md": "1", "x/y/two.md": "2", "f.txt": "t" });
  const r = await projectSources(root, ["f.txt", "x", "gone.md", "/etc/hosts", "../up.md"]);
  assert.deepEqual(
    r.sources.map((s) => [s.id, s.kind]),
    [
      ["f.txt", "extra"],
      ["x/one.md", "extra"],
      ["x/y/two.md", "extra"],
    ],
  );
  assert.deepEqual(r.warnings, [
    "guidelines.extra: not found: gone.md",
    "guidelines.extra: outside the project: /etc/hosts",
    "guidelines.extra: outside the project: ../up.md",
  ]);
});

test("an extra that names README.md wins; README.md is not listed again", async () => {
  const root = await repo({ "README.md": "r" });
  const r = await projectSources(root, ["README.md"]);
  assert.deepEqual(
    r.sources.map((s) => [s.id, s.kind]),
    [["README.md", "extra"]],
  );
});

test("a file over 256 KiB is skipped with a warning", async () => {
  const root = await repo({ "AGENTS.md": "x".repeat(300 * 1024), "README.md": "r" });
  const r = await projectSources(root, []);
  assert.deepEqual(
    r.sources.map((s) => s.id),
    ["README.md"],
  );
  assert.deepEqual(r.warnings, ["AGENTS.md: skipped, larger than 256 KiB"]);
});

test("rules keep the paths from their front matter", async () => {
  const root = await repo({
    ".claude/rules/api.md": '---\npaths:\n  - "src/api/**/*.ts"\n---\nrule',
    ".claude/rules/all.md": "no front matter",
  });
  const { sources } = await projectSources(root, []);
  assert.deepEqual(
    sources.map((s) => [s.id, s.paths]),
    [
      [".claude/rules/all.md", undefined],
      [".claude/rules/api.md", ["src/api/**/*.ts"]],
    ],
  );
});

test("a symlink that leads outside the project is skipped; one inside is deduplicated", async () => {
  const outside = await repo({ "secret.md": "s" });
  const root = await repo({ "AGENTS.md": "a" });
  await symlink(join(outside, "secret.md"), join(root, "CLAUDE.md"));
  await mkdir(join(root, ".claude", "rules"), { recursive: true });
  await symlink(join(root, "AGENTS.md"), join(root, ".claude", "rules", "same.md"));
  const r = await projectSources(root, []);
  assert.deepEqual(
    r.sources.map((s) => s.id),
    ["AGENTS.md"],
  );
  assert.deepEqual(r.warnings, ["CLAUDE.md: outside the project, skipped"]);
});

test("an unreadable file is skipped with a warning", {
  skip: process.getuid?.() === 0,
}, async () => {
  const root = await repo({ "AGENTS.md": "a", "README.md": "r" });
  await chmod(join(root, "AGENTS.md"), 0o000);
  const r = await projectSources(root, []);
  assert.deepEqual(
    r.sources.map((s) => s.id),
    ["README.md"],
  );
  assert.deepEqual(r.warnings, ["AGENTS.md: cannot read: EACCES"]);
});
