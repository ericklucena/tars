import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { ensureTars, GITIGNORE, OutputError, type OutputFile, writeOutput } from "./store.ts";

const NOW = new Date(2026, 11, 10, 14, 30, 5);
const STAMP = "2026-12-10T14-30-05";

function temp(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), "tars-out-")));
}

const JSON_FILE: OutputFile[] = [{ ext: "json", content: "{}" }];
const write = (root: string, files: OutputFile[] = JSON_FILE, label = "Feature X") =>
  writeOutput({ root, type: "reviews", label, files, now: NOW });

test("first write creates the folders, the file and .gitignore", async () => {
  const root = temp();
  const r = await write(root);
  assert.deepEqual(r, {
    base: `.tars/reviews/${STAMP}-feature-x`,
    files: [join(root, `.tars/reviews/${STAMP}-feature-x.json`)],
    gitignoreCreated: true,
  });
  assert.equal(readFileSync(join(root, ".tars/reviews", `${STAMP}-feature-x.json`), "utf8"), "{}");
  assert.equal(readFileSync(join(root, ".tars/.gitignore"), "utf8"), GITIGNORE);
});

test("a set shares one base name; contents are byte-exact", async () => {
  const root = temp();
  const bytes = new Uint8Array([0, 255, 10, 13, 128]);
  const r = await write(root, [
    { ext: "json", content: "j" },
    { ext: "md", content: "# m\n" },
    { ext: "html", content: bytes },
  ]);
  assert.deepEqual(
    r.files.map((f) => f.slice(root.length + 1)),
    ["json", "md", "html"].map((e) => `.tars/reviews/${STAMP}-feature-x.${e}`),
  );
  assert.deepEqual(new Uint8Array(readFileSync(r.files[2] as string)), bytes);
  assert.equal(readFileSync(r.files[1] as string, "utf8"), "# m\n");
});

test("the second write leaves .gitignore alone, even when edited", async () => {
  const root = temp();
  await write(root);
  writeFileSync(join(root, ".tars/.gitignore"), "edited\n");
  const r = await write(root, [{ ext: "md", content: "x" }], "other");
  assert.equal(r.gitignoreCreated, false);
  assert.equal(readFileSync(join(root, ".tars/.gitignore"), "utf8"), "edited\n");
});

test("same second and label: -2, -3, nothing overwritten", async () => {
  const root = temp();
  const a = await write(root, [{ ext: "json", content: "a" }]);
  const b = await write(root, [{ ext: "json", content: "b" }]);
  const c = await write(root, [{ ext: "json", content: "c" }]);
  assert.deepEqual(
    [a.base, b.base, c.base],
    [0, 1, 2].map((i) => `.tars/reviews/${STAMP}-feature-x${i === 0 ? "" : `-${i + 1}`}`),
  );
  assert.deepEqual(
    [a, b, c].map((r) => readFileSync(r.files[0] as string, "utf8")),
    ["a", "b", "c"],
  );
});

test("a clash on a later extension moves the whole set and leaves no stray file", async () => {
  const root = temp();
  mkdirSync(join(root, ".tars/reviews"), { recursive: true });
  writeFileSync(join(root, `.tars/reviews/${STAMP}-feature-x.md`), "old");
  const r = await write(root, [
    { ext: "json", content: "j" },
    { ext: "md", content: "m" },
  ]);
  assert.equal(r.base, `.tars/reviews/${STAMP}-feature-x-2`);
  assert.deepEqual(readdirSync(join(root, ".tars/reviews")).sort(), [
    `${STAMP}-feature-x-2.json`,
    `${STAMP}-feature-x-2.md`,
    `${STAMP}-feature-x.md`,
  ]);
  assert.equal(readFileSync(join(root, `.tars/reviews/${STAMP}-feature-x.md`), "utf8"), "old");
});

test("the onboarding type is accepted", async () => {
  const root = mkdtempSync(join(tmpdir(), "tars-store-onboarding-"));
  const r = await writeOutput({
    root,
    type: "onboarding",
    label: "shop web",
    files: [{ ext: "md", content: "x" }],
  });
  assert.ok(r.base.startsWith(".tars/onboarding/"));
});

test("the explain type is accepted", async () => {
  const root = temp();
  const r = await writeOutput({
    root,
    type: "explain",
    label: "src/cart",
    files: JSON_FILE,
    now: NOW,
  });
  assert.equal(r.base, `.tars/explain/${STAMP}-src-cart`);
  assert.ok(readdirSync(join(root, ".tars/explain")).includes(`${STAMP}-src-cart.json`));
});

test("the project's own .gitignore is untouched", async () => {
  const root = temp();
  writeFileSync(join(root, ".gitignore"), "node_modules\r\n");
  await write(root);
  assert.equal(readFileSync(join(root, ".gitignore"), "utf8"), "node_modules\r\n");
});

async function rejects(call: () => Promise<unknown>, message: RegExp) {
  await assert.rejects(call, (e) => e instanceof OutputError && message.test(e.message));
}

test("tickets is an output folder", async () => {
  const root = temp();
  const r = await writeOutput({
    root,
    type: "tickets",
    label: "ABC-123",
    files: JSON_FILE,
    now: NOW,
  });
  assert.equal(r.base, `.tars/tickets/${STAMP}-abc-123`);
});

test("bad input is refused and nothing is created", async () => {
  const root = temp();
  const ok = [{ ext: "json", content: "" }];
  await rejects(
    () => writeOutput({ root, type: "nope" as "mr", label: "x", files: ok }),
    /^unknown output type: nope$/,
  );
  for (const ext of [".md", "MD", "j/s", ""]) {
    await rejects(() => write(root, [{ ext, content: "" }]), /^invalid extension: /);
  }
  await rejects(
    () =>
      write(root, [
        { ext: "md", content: "" },
        { ext: "md", content: "" },
      ]),
    /^repeated extension: md$/,
  );
  await rejects(() => write(root, []), /^no files to write$/);
  assert.deepEqual(readdirSync(root), []);
});

test("symbolic links and files in place of folders are refused", async () => {
  const outside = temp();
  const a = temp();
  symlinkSync(outside, join(a, ".tars"));
  await rejects(() => write(a), /^\.tars is a symbolic link$/);
  assert.deepEqual(readdirSync(outside), []);

  const b = temp();
  mkdirSync(join(b, ".tars"));
  symlinkSync(outside, join(b, ".tars/reviews"));
  await rejects(() => write(b), /^\.tars\/reviews is a symbolic link$/);
  assert.deepEqual(readdirSync(outside), []);

  const c = temp();
  mkdirSync(join(c, ".tars"));
  writeFileSync(join(c, ".tars/reviews"), "a file");
  await rejects(() => write(c), /\.tars\/reviews exists and is not a folder/);

  const d = temp();
  writeFileSync(join(d, ".tars"), "a file");
  await rejects(() => write(d), /\.tars exists and is not a folder/);
});

test("git ignores the output and keeps config and guidelines", async (t) => {
  try {
    execFileSync("git", ["--version"], { stdio: "ignore" });
  } catch {
    t.skip("git is not available");
    return;
  }
  const root = temp();
  execFileSync("git", ["init", "-q"], { cwd: root });
  await write(root);
  await writeOutput({
    root,
    type: "mr",
    label: "x",
    files: [{ ext: "md", content: "m" }],
    now: NOW,
  });
  writeFileSync(join(root, ".tars/config.yml"), "version: 1\n");
  mkdirSync(join(root, ".tars/guidelines"));
  writeFileSync(join(root, ".tars/guidelines/a.md"), "a");
  const status = execFileSync("git", ["status", "--porcelain", "-uall"], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean)
    .sort();
  assert.deepEqual(status, []);
});

test("two writes at once into a new project both succeed under different names", async () => {
  const root = temp();
  const [a, b] = await Promise.all([write(root), write(root)]);
  assert.notEqual(a.base, b.base);
  assert.deepEqual([a.base, b.base].sort(), [
    `.tars/reviews/${STAMP}-feature-x`,
    `.tars/reviews/${STAMP}-feature-x-2`,
  ]);
  assert.equal([a, b].filter((r) => r.gitignoreCreated).length, 1);
});

test("ensureTars creates .tars and .gitignore once, and never rewrites it", async () => {
  const root = temp();
  assert.deepEqual(await ensureTars(root), { gitignoreCreated: true });
  assert.equal(readFileSync(join(root, ".tars/.gitignore"), "utf8"), GITIGNORE);
  assert.deepEqual(readdirSync(join(root, ".tars")), [".gitignore"]);
  writeFileSync(join(root, ".tars/.gitignore"), "mine\n");
  assert.deepEqual(await ensureTars(root), { gitignoreCreated: false });
  assert.equal(readFileSync(join(root, ".tars/.gitignore"), "utf8"), "mine\n");
});

test("ensureTars refuses a symbolic link or a file in place of .tars", async () => {
  const a = temp();
  symlinkSync(temp(), join(a, ".tars"));
  await assert.rejects(
    ensureTars(a),
    (e) => e instanceof OutputError && /symbolic link/.test(e.message),
  );
  const b = temp();
  writeFileSync(join(b, ".tars"), "x");
  await assert.rejects(
    ensureTars(b),
    (e) => e instanceof OutputError && /not a folder/.test(e.message),
  );
});
