import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { renderDiagramChat } from "../core/diagram/render/chat.ts";
import { renderMermaid } from "../core/diagram/render/mermaid.ts";
import { validateDiagramFile } from "../core/diagram/validate.ts";
import { commitAll, makeRepo, put } from "../core/target/test-repo.ts";

const bundle = resolve("extensions/tars/scripts/diagram.mjs");
const DRAFT = ".tars/drafts/diagram.json";

function run(args: string[], cwd: string) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.XDG_CONFIG_HOME;
  return spawnSync(process.execPath, [bundle, ...args], { encoding: "utf8", cwd, env });
}

/** A project that is not a git repository, with the file the diagrams cite. */
function project(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "tars-diagram-bin-")));
  put(dir, "src/cart.ts", "export function add() {\n  return 1;\n}\n");
  return dir;
}

function diagram(over: Record<string, unknown> = {}) {
  return {
    kind: "sequence",
    title: "Adding an item",
    participants: [
      { id: "ui", label: "Cart page" },
      { id: "cart", label: "Cart", source: { file: "src/cart.ts", startLine: 1, endLine: 3 } },
    ],
    steps: [
      { message: { from: "ui", to: "cart", text: "add", style: "call" } },
      { message: { from: "cart", to: "ui", text: "ok", style: "reply" } },
    ],
    ...over,
  };
}

const draft = (d: unknown = diagram(), subject = "how adding works") => ({ subject, diagram: d });
const write = (dir: string, value: unknown, path = DRAFT) =>
  put(dir, path, typeof value === "string" ? value : JSON.stringify(value));

test("a valid draft: three files with one name, the draft removed, one JSON line", () => {
  const dir = project();
  write(dir, draft());
  const r = run(["--project", dir, "--draft", DRAFT], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, "");
  assert.equal(r.stdout.trim().split("\n").length, 1);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(Object.keys(out), ["base", "files", "kind", "gitignoreCreated", "chat"]);
  assert.match(
    out.base,
    /^\.tars\/diagrams\/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-how-adding-works$/,
  );
  assert.deepEqual(out.files, [
    join(dir, `${out.base}.json`),
    join(dir, `${out.base}.md`),
    join(dir, `${out.base}.mmd`),
  ]);
  assert.equal(out.kind, "sequence");
  assert.equal(out.gitignoreCreated, true);
  const file = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.deepEqual(validateDiagramFile(file), []);
  assert.deepEqual(file.sources, ["src/cart.ts"]);
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  assert.equal(file.tool.version, pkg.version);
  assert.equal(out.chat, renderDiagramChat(file, `${out.base}.md`));
  assert.equal(readFileSync(out.files[2], "utf8"), renderMermaid(file.diagram));
  assert.ok(readFileSync(out.files[1], "utf8").startsWith("# Adding an item\n"));
  assert.equal(existsSync(join(dir, DRAFT)), false);
  assert.ok(existsSync(join(dir, ".tars/.gitignore")));
});

test("a second run saves a second set and does not create the .gitignore again", () => {
  const dir = project();
  write(dir, draft());
  assert.equal(
    JSON.parse(run(["--project", dir, "--draft", DRAFT], dir).stdout).gitignoreCreated,
    true,
  );
  write(dir, draft());
  const second = run(["--project", dir, "--draft", DRAFT], dir);
  assert.equal(JSON.parse(second.stdout).gitignoreCreated, false);
  const names = readdirSync(join(dir, ".tars/diagrams"));
  assert.equal(names.length, 6);
});

test("it needs no git repository, and works inside one", () => {
  const repo = makeRepo();
  put(repo, "src/cart.ts", "export function add() {\n  return 1;\n}\n");
  commitAll(repo, "init");
  write(repo, draft());
  const r = run(["--project", repo, "--draft", DRAFT], repo);
  assert.equal(r.status, 0, r.stderr);
});

test("the working directory may be elsewhere", () => {
  const dir = project();
  write(dir, draft());
  const r = run(["--project", dir, "--draft", DRAFT], tmpdir());
  assert.equal(r.status, 0, r.stderr);
});

function exit1(value: unknown, expected: RegExp, dir = project()) {
  write(dir, value);
  const r = run(["--project", dir, "--draft", DRAFT], dir);
  assert.equal(r.status, 1, r.stderr);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, expected);
  assert.ok(existsSync(join(dir, DRAFT)), "the draft is kept");
  assert.equal(existsSync(join(dir, ".tars/diagrams")), false);
  return r.stderr;
}

test("exit 1: a message style that is not listed is one line", () => {
  const d = diagram();
  (d.steps[1] as { message: { style: string } }).message.style = "shout";
  const err = exit1(
    draft(d),
    /^draft: diagram\.steps\[1\]\.message\.style: must be one of call, reply, async \(got shout\)\ndiagram: 1 problem; fix \.tars\/drafts\/diagram\.json and run again\n$/,
  );
  assert.equal(err.split("\n").length, 3);
});

test("exit 1: a reference to a participant that does not exist", () => {
  const d = diagram();
  (d.steps[0] as { message: { to: string } }).message.to = "ghost";
  exit1(draft(d), /^draft: diagram\.steps\[0\]\.message\.to: no participant ghost\n/);
});

test("exit 1: a source file that does not exist, and no source at all", () => {
  const d = diagram();
  (d.participants[1] as { source: { file: string } }).source = { file: "src/gone.ts" } as never;
  exit1(
    draft(d),
    /^draft: diagram\.participants\[1\]\.source\.file: src\/gone\.ts does not exist\n/,
  );
  const none = diagram({
    participants: [
      { id: "ui", label: "UI" },
      { id: "cart", label: "Cart" },
    ],
  });
  exit1(
    draft(none),
    /^draft: diagram: no item says where it is in the code; give at least one a source\n/,
  );
});

test("exit 1: endLine past the end of the file", () => {
  const d = diagram();
  (d.participants[1] as { source: object }).source = {
    file: "src/cart.ts",
    startLine: 1,
    endLine: 9,
  };
  exit1(draft(d), /endLine 9 is past the end of src\/cart\.ts \(3 lines\)/);
});

test("exit 1: a file outside the project through a link is refused", () => {
  const dir = project();
  const outside = realpathSync(mkdtempSync(join(tmpdir(), "tars-out-")));
  writeFileSync(join(outside, "x.ts"), "x\n");
  mkdirSync(join(dir, "ln"), { recursive: true });
  symlinkSync(join(outside, "x.ts"), join(dir, "ln/x.ts"));
  const d = diagram();
  (d.participants[1] as { source: object }).source = { file: "ln/x.ts" };
  exit1(draft(d), /ln\/x\.ts is outside the project/, dir);
});

test("exit 1: a missing subject, text that is not JSON", () => {
  exit1({ diagram: diagram() }, /^draft: missing key: subject\n/);
  exit1("{not json", /^draft: not valid JSON: /);
});

test("exit 1: 25 problems give 20 lines and a count", () => {
  const d = diagram({
    steps: Array.from({ length: 25 }, () => ({
      message: { from: "ghost", to: "cart", text: "x", style: "call" },
    })),
  });
  const err = exit1(draft(d), /\n$/);
  const lines = err.trimEnd().split("\n");
  assert.equal(lines.length, 22);
  assert.equal(lines[20], "draft: … and 5 more");
  assert.equal(lines[21], "diagram: 25 problems; fix .tars/drafts/diagram.json and run again");
});

function exit2(args: string[], cwd: string, expected: RegExp) {
  const r = run(args, cwd);
  assert.equal(r.status, 2, r.stderr);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, expected);
}

test("exit 2: no --draft, an unknown option, --project not a folder", () => {
  const dir = project();
  exit2(["--project", dir], dir, /^diagram: --draft is required\n$/);
  exit2(
    ["--project", dir, "--draft", DRAFT, "--branch"],
    dir,
    /^diagram: Unknown option '--branch'/,
  );
  exit2(
    ["--project", join(dir, "nope"), "--draft", DRAFT],
    dir,
    /^diagram: --project is not a directory: /,
  );
});

test("exit 2: the draft outside .tars/drafts, and a draft that is not there", () => {
  const dir = project();
  write(dir, draft(), "other/diagram.json");
  exit2(
    ["--project", dir, "--draft", "other/diagram.json"],
    dir,
    /^diagram: the draft must be inside /,
  );
  assert.ok(existsSync(join(dir, "other/diagram.json")));
  exit2(["--project", dir, "--draft", DRAFT], dir, /^diagram: draft not found: /);
});

test("exit 2: an invalid config", () => {
  const dir = project();
  write(dir, draft());
  put(dir, ".tars/config.yml", "voice:\n  humor: 150\n");
  exit2(
    ["--project", dir, "--draft", DRAFT],
    dir,
    /^diagram: invalid config; \/tars shows the problems\n$/,
  );
  assert.ok(existsSync(join(dir, DRAFT)));
});
