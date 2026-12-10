import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  ConfigReadError,
  displayPath,
  findProjectRoot,
  formatProblems,
  loadConfig,
  personalConfigPath,
} from "./load.ts";

async function temp(): Promise<string> {
  return await realpath(await mkdtemp(join(tmpdir(), "tars-cfg-")));
}

test("findProjectRoot: .git above", async () => {
  const d = await temp();
  await mkdir(join(d, ".git"));
  await mkdir(join(d, "a", "b"), { recursive: true });
  assert.equal(await findProjectRoot(join(d, "a", "b")), d);
});

test("findProjectRoot: .tars above", async () => {
  const d = await temp();
  await mkdir(join(d, ".tars"));
  await mkdir(join(d, "a"), { recursive: true });
  assert.equal(await findProjectRoot(join(d, "a")), d);
});

test("findProjectRoot: a package's own .tars wins over the repo", async () => {
  const d = await temp();
  await mkdir(join(d, ".git"));
  await mkdir(join(d, "pkg", ".tars"), { recursive: true });
  await mkdir(join(d, "pkg", "src"));
  assert.equal(await findProjectRoot(join(d, "pkg", "src")), join(d, "pkg"));
});

test("findProjectRoot: .git as a file counts", async () => {
  const d = await temp();
  await writeFile(join(d, ".git"), "gitdir: elsewhere\n");
  assert.equal(await findProjectRoot(d), d);
});

test("findProjectRoot: .tars as a file is ignored", async () => {
  const d = await temp();
  await mkdir(join(d, "repo", ".git"), { recursive: true });
  await mkdir(join(d, "repo", "x"));
  await writeFile(join(d, "repo", "x", ".tars"), "");
  assert.equal(await findProjectRoot(join(d, "repo", "x")), join(d, "repo"));
});

test("findProjectRoot: neither falls back to the working directory", async () => {
  const d = await temp();
  assert.equal(await findProjectRoot(d), d);
});

test("personalConfigPath follows XDG", () => {
  assert.equal(personalConfigPath({ XDG_CONFIG_HOME: "/x/cfg" }, "/h"), "/x/cfg/tars/config.yml");
  assert.equal(personalConfigPath({}, "/h"), "/h/.config/tars/config.yml");
  assert.equal(personalConfigPath({ XDG_CONFIG_HOME: "" }, "/h"), "/h/.config/tars/config.yml");
  assert.equal(personalConfigPath({ XDG_CONFIG_HOME: "rel" }, "/h"), "/h/.config/tars/config.yml");
});

test("displayPath", () => {
  const personal = "/h/.config/tars/config.yml";
  assert.equal(displayPath(personal, "/h", "/h/p", "personal"), "~/.config/tars/config.yml");
  assert.equal(displayPath("/h/p/.tars/config.yml", "/h", "/h/p", "project"), ".tars/config.yml");
  assert.equal(
    displayPath("/h/q/.tars/config.yml", "/h", "/h/p", "project"),
    "~/q/.tars/config.yml",
  );
  assert.equal(
    displayPath("/x/cfg/tars/config.yml", "/h", "/h/p", "personal"),
    "/x/cfg/tars/config.yml",
  );
  // a working directory equal to home still shows the personal file as ~/…
  assert.equal(displayPath(personal, "/h", "/h", "personal"), "~/.config/tars/config.yml");
});

async function setup() {
  const home = await temp();
  const root = await temp();
  await mkdir(join(home, ".config", "tars"), { recursive: true });
  await mkdir(join(root, ".tars"), { recursive: true });
  return { home, root, personalPath: join(home, ".config", "tars", "config.yml") };
}

test("loadConfig: no files gives defaults", async () => {
  const s = await setup();
  const r = await loadConfig({ ...s, cwd: s.root });
  assert.ok(r.ok);
  assert.deepEqual(r.files, { personal: null, project: null });
  assert.equal(r.config.voice.humor, 30);
});

test("loadConfig: merges both files with origins", async () => {
  const s = await setup();
  await writeFile(s.personalPath, "voice:\n  humor: 10\n");
  await writeFile(join(s.root, ".tars", "config.yml"), "review:\n  defaultLevel: deep\n");
  const r = await loadConfig({ ...s, cwd: s.root });
  assert.ok(r.ok);
  assert.equal(r.config.voice.humor, 10);
  assert.equal(r.origin["voice.humor"], "personal");
  assert.equal(r.origin["review.defaultLevel"], "project");
  assert.equal(r.files.personal, s.personalPath);
});

test("loadConfig: problems from both files, personal first, shown with display paths", async () => {
  const s = await setup();
  await writeFile(s.personalPath, "voice:\n  humor: 500\n");
  await writeFile(join(s.root, ".tars", "config.yml"), "review:\n  levl: 1\n  defaultLevel: x\n");
  const r = await loadConfig({ ...s, cwd: s.root });
  assert.ok(!r.ok);
  assert.deepEqual(
    r.problems.map((p) => `${p.file}:${p.line}`),
    ["~/.config/tars/config.yml:2", ".tars/config.yml:2", ".tars/config.yml:3"],
  );
  const text = formatProblems(r.problems);
  assert.match(text, /\nconfig: 3 problems\n$/);
});

test("loadConfig: a YAML error is reported with its line", async () => {
  const s = await setup();
  await writeFile(join(s.root, ".tars", "config.yml"), "a: 1\na: 2\n");
  const r = await loadConfig({ ...s, cwd: s.root });
  assert.ok(!r.ok);
  assert.equal(r.problems[0]?.line, 2);
  assert.match(formatProblems(r.problems), /^\.tars\/config\.yml:2: YAML: /);
});

test("loadConfig: config.yml that is a directory throws ConfigReadError", async () => {
  const s = await setup();
  await mkdir(join(s.root, ".tars", "config.yml"));
  await assert.rejects(loadConfig({ ...s, cwd: s.root }), ConfigReadError);
});

test("formatProblems: singular", () => {
  assert.match(
    formatProblems([{ file: "f", line: 1, key: "", message: "m" }]),
    /config: 1 problem\n$/,
  );
});
