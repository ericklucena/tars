import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { GITIGNORE } from "../core/output/store.ts";

const bundle = resolve("extensions/tars/scripts/set.mjs");

function temp(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), "tars-set-")));
}

interface Setup {
  project: string;
  xdg: string;
  personal: string;
  projectFile: string;
}

function setup(files: { project?: string; personal?: string } = {}): Setup {
  const project = temp();
  const xdg = temp();
  mkdirSync(join(project, ".tars"));
  const s = {
    project,
    xdg,
    personal: join(xdg, "tars", "config.yml"),
    projectFile: join(project, ".tars", "config.yml"),
  };
  if (files.project !== undefined) writeFileSync(s.projectFile, files.project);
  if (files.personal !== undefined) {
    mkdirSync(join(xdg, "tars"));
    writeFileSync(s.personal, files.personal);
  }
  return s;
}

function run(s: Setup, args: string[], cwd = s.project) {
  const env: NodeJS.ProcessEnv = { ...process.env, HOME: temp(), XDG_CONFIG_HOME: s.xdg };
  return spawnSync(process.execPath, [bundle, "--project", s.project, ...args], {
    encoding: "utf8",
    cwd,
    env,
  });
}

const json = (r: ReturnType<typeof run>) => {
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};
const read = (path: string) => readFileSync(path, "utf8");

test("humor goes to the personal file by default; the file is created", () => {
  const s = setup();
  const out = json(run(s, ["humor", "60"]));
  assert.deepEqual(out, {
    scope: "personal",
    file: s.personal,
    display: s.personal,
    key: "voice.humor",
    previous: null,
    value: 60,
    default: 30,
    written: true,
    created: true,
    effective: { value: 60, origin: "personal" },
  });
  assert.equal(read(s.personal), "voice:\n  humor: 60\n");
  assert.ok(!existsSync(s.projectFile));
});

test("other keys go to the project file, shown as .tars/config.yml, whatever the cwd", () => {
  const s = setup({ project: "# team\nvoice: {humor: 10}\n" });
  const out = json(run(s, ["level", "deep"], temp()));
  assert.equal(out.scope, "project");
  assert.equal(out.display, ".tars/config.yml");
  assert.equal(out.file, s.projectFile);
  assert.equal(out.created, false);
  assert.equal(read(s.projectFile), "# team\nvoice: {humor: 10}\nreview:\n  defaultLevel: deep\n");
  assert.ok(!existsSync(s.personal));
});

test("--file overrides the default; .tars/ is created when missing", () => {
  const s = setup();
  const out = json(run(s, ["--file", "project", "humor", "40"]));
  assert.equal(out.scope, "project");
  assert.equal(read(s.projectFile), "voice:\n  humor: 40\n");
  const bare = temp();
  const b: Setup = {
    project: bare,
    xdg: temp(),
    personal: "",
    projectFile: join(bare, ".tars", "config.yml"),
  };
  const created = json(run(b, ["level", "quick"]));
  assert.equal(created.created, true);
  assert.equal(readFileSync(join(bare, ".tars/.gitignore"), "utf8"), GITIGNORE);
  assert.equal(read(b.projectFile), "review:\n  defaultLevel: quick\n");
});

test("--dry-run writes nothing and reports what would happen", () => {
  const s = setup({ personal: "voice:\n  humor: 20\n" });
  const out = json(run(s, ["--dry-run", "humor", "70"]));
  assert.equal(out.written, false);
  assert.equal(out.previous, 20);
  assert.equal(out.value, 70);
  assert.deepEqual(out.effective, { value: 70, origin: "personal" });
  assert.equal(read(s.personal), "voice:\n  humor: 20\n");
});

test("an unchanged value is not written", () => {
  const s = setup({ personal: "voice:\n  humor: 60  # same\n" });
  const out = json(run(s, ["humor", "60"]));
  assert.equal(out.written, false);
  assert.equal(out.created, false);
  assert.equal(read(s.personal), "voice:\n  humor: 60  # same\n");
});

test("a project value overrides a personal one: effective says so", () => {
  const s = setup({ project: "voice:\n  humor: 40\n" });
  const out = json(run(s, ["humor", "70"]));
  assert.equal(out.scope, "personal");
  assert.deepEqual(out.effective, { value: 40, origin: "project" });
});

test("a personal file that is a symlink stays a symlink", () => {
  const s = setup();
  const real = join(temp(), "real.yml");
  writeFileSync(real, "voice:\n  humor: 5\n");
  mkdirSync(join(s.xdg, "tars"));
  symlinkSync(real, s.personal);
  json(run(s, ["humor", "55"]));
  assert.ok(lstatSync(s.personal).isSymbolicLink());
  assert.equal(read(real), "voice:\n  humor: 55\n");
});

test("--unset removes the key; a reset of a missing key changes nothing", () => {
  const s = setup({ project: "review:\n  defaultLevel: deep\nstacks: auto\n" });
  const out = json(run(s, ["--unset", "level"]));
  assert.equal(out.written, true);
  assert.equal(out.value, null);
  assert.equal(out.previous, "deep");
  assert.deepEqual(out.effective, { value: "standard", origin: "default" });
  assert.equal(read(s.projectFile), "stacks: auto\n");
  const again = json(run(s, ["--unset", "level"]));
  assert.equal(again.written, false);
  assert.equal(again.previous, null);
});

test("value types: lists, text with braces, stacks", () => {
  const s = setup();
  json(run(s, ["renderers", "chat,", "html"]));
  json(run(s, ["mr.titleFormat", "{key}", "{type}:", "{summary}"]));
  json(run(s, ["stacks", "java,", "react-vite"]));
  assert.equal(
    read(s.projectFile),
    'review:\n  renderers: [chat, html]\nmr:\n  titleFormat: "{key} {type}: {summary}"\nstacks: [java, react-vite]\n',
  );
});

test("exit 1, nothing written: bad value, unknown key, version, unknown stack", () => {
  const s = setup({ project: "stacks: auto\n" });
  const bad = run(s, ["humor", "150"]);
  assert.equal(bad.status, 1);
  assert.equal(
    bad.stderr,
    `${s.personal}:2: voice.humor: must be an integer from 0 to 100 (got 150)\nset: nothing written\n`,
  );
  const word = run(s, ["humor", "loud"]);
  assert.equal(word.status, 1);
  assert.equal(
    word.stderr,
    'set: voice.humor: must be an integer (got "loud")\nset: nothing written\n',
  );
  const unknown = run(s, ["token", "x"]);
  assert.equal(unknown.status, 1);
  assert.match(
    unknown.stderr,
    /^set: unknown key "token" \(keys: voice\.humor, .*short names: humor, level, renderers\)\nset: nothing written\n$/,
  );
  const version = run(s, ["version", "2"]);
  assert.equal(version.status, 1);
  assert.equal(version.stderr, 'set: "version" cannot be changed\nset: nothing written\n');
  const stack = run(s, ["stacks", "nope"]);
  assert.equal(stack.status, 1);
  assert.match(
    stack.stderr,
    /^\S+config\.yml:1: stacks\[0\]: unknown profile "nope" \(available: .*\)\nset: nothing written\n$/,
  );
  assert.equal(read(s.projectFile), "stacks: auto\n");
  assert.ok(!existsSync(s.personal));
});

test("an invalid file is refused, unless the change repairs it", () => {
  const s = setup({ project: "voice:\n  humor: 150\nreview:\n  defaultLevel: deep\n" });
  const refused = run(s, ["--file", "project", "level", "quick"]);
  assert.equal(refused.status, 1);
  assert.match(
    refused.stderr,
    /voice\.humor: must be an integer from 0 to 100 \(got 150\)\nset: nothing written\n$/,
  );
  assert.equal(read(s.projectFile), "voice:\n  humor: 150\nreview:\n  defaultLevel: deep\n");
  json(run(s, ["--file", "project", "--unset", "humor"]));
  assert.equal(read(s.projectFile), "review:\n  defaultLevel: deep\n");
});

test("a file that is not YAML is refused and left alone", () => {
  const s = setup({ project: "voice: [unclosed\n" });
  const r = run(s, ["level", "deep"]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /YAML: /);
  assert.equal(read(s.projectFile), "voice: [unclosed\n");
});

test("a file whose top level is not a mapping is refused and left alone", () => {
  for (const text of ["hello\n", "- a\n"]) {
    const s = setup({ project: text });
    const r = run(s, ["level", "deep"]);
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stderr, /:1: must be a mapping of keys, not a \w+\nset: nothing written\n$/);
    assert.equal(read(s.projectFile), text);
  }
});

test("exit 2: no key, no value, unknown option, bad --file, --project not a directory", () => {
  const s = setup();
  for (const args of [
    [],
    ["humor"],
    ["--nope"],
    ["--file", "both", "humor", "1"],
    ["--unset", "humor", "extra"],
  ]) {
    const r = run(s, args);
    assert.equal(r.status, 2, args.join(" "));
    assert.match(r.stderr, /^set: /);
  }
  const env = { ...process.env, XDG_CONFIG_HOME: s.xdg };
  const missing = spawnSync(
    process.execPath,
    [bundle, "--project", join(s.project, "absent"), "humor", "1"],
    {
      encoding: "utf8",
      env,
    },
  );
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /^set: --project is not a directory: /);
});
