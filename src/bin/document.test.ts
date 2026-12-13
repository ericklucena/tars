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
import {
  renderBrainstormChat,
  renderExplanationChat,
  renderOnboardingChat,
} from "../core/document/render/chat.ts";
import {
  renderBrainstormMarkdown,
  renderExplanationMarkdown,
  renderOnboardingMarkdown,
} from "../core/document/render/markdown.ts";
import { validateDocumentFile } from "../core/document/validate.ts";
import { commitAll, makeRepo, put } from "../core/target/test-repo.ts";

// biome-ignore lint/suspicious/noExplicitAny: drafts are edited by path
type Json = Record<string, any>;

const bundle = resolve("extensions/tars/scripts/document.mjs");
const DRAFT = ".tars/drafts/explain.json";
const CART = "export function add() {\n  return 1;\n}\n";

function run(args: string[], cwd: string) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.XDG_CONFIG_HOME;
  return spawnSync(process.execPath, [bundle, ...args], { encoding: "utf8", cwd, env });
}

/** A project that is not a git repository, with the file the drafts cite. */
function project(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "tars-document-bin-")));
  put(dir, "src/cart.ts", CART);
  return dir;
}

function document(): Json {
  return {
    kind: "explanation",
    title: "Adding an item",
    purpose: "The cart keeps what a shopper wants to buy.",
    entryPoints: [
      {
        name: "add",
        text: "Adds one item.",
        source: { file: "src/cart.ts", startLine: 1, endLine: 3 },
      },
    ],
    flow: {
      text: "The page calls add.",
      diagram: {
        kind: "sequence",
        title: "Adding",
        participants: [
          { id: "ui", label: "Cart page" },
          { id: "cart", label: "Cart", source: { file: "src/cart.ts" } },
        ],
        steps: [
          { message: { from: "ui", to: "cart", text: "add", style: "call" } },
          { message: { from: "cart", to: "ui", text: "ok", style: "reply" } },
        ],
      },
    },
    dependencies: [{ name: "uuid", text: "Makes an id." }],
    gotchas: [
      {
        name: "cap",
        text: "Capped at 99.",
        source: { file: "src/cart.ts", startLine: 2, endLine: 2 },
      },
    ],
  };
}

const draft = (d: unknown = document(), subject = "how adding works") => ({ subject, document: d });
const write = (dir: string, value: unknown, path = DRAFT) =>
  put(dir, path, typeof value === "string" ? value : JSON.stringify(value));

test("a valid draft: two files with one name, the draft removed, one JSON line", () => {
  const dir = project();
  write(dir, draft());
  const r = run(["--project", dir, "--draft", DRAFT], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, "");
  assert.equal(r.stdout.trim().split("\n").length, 1);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(Object.keys(out), [
    "base",
    "files",
    "kind",
    "saved",
    "gitignoreCreated",
    "chat",
  ]);
  assert.match(out.base, /^\.tars\/explain\/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-how-adding-works$/);
  assert.deepEqual(out.files, [join(dir, `${out.base}.json`), join(dir, `${out.base}.md`)]);
  assert.equal(out.kind, "explanation");
  assert.equal(out.gitignoreCreated, true);
  const file = JSON.parse(readFileSync(out.files[0], "utf8"));
  assert.deepEqual(validateDocumentFile(file), []);
  assert.deepEqual(file.sources, ["src/cart.ts"]);
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  assert.equal(file.tool.version, pkg.version);
  assert.equal(out.chat, renderExplanationChat(file, `${out.base}.md`));
  assert.equal(readFileSync(out.files[1], "utf8"), renderExplanationMarkdown(file));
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
  assert.equal(readdirSync(join(dir, ".tars/explain")).length, 4);
});

test("it needs no git repository, and works inside one", () => {
  const repo = makeRepo();
  put(repo, "src/cart.ts", CART);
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
  assert.equal(existsSync(join(dir, ".tars/explain")), false);
  return r.stderr;
}

test("exit 1: an item text with a line break is one line", () => {
  const d = document();
  d.gotchas[0].text = "a\nb";
  const err = exit1(draft(d), /^draft: document\.gotchas\[0\]\.text: /);
  assert.ok(err.endsWith("document: 1 problem; fix .tars/drafts/explain.json and run again\n"));
});

test("exit 1: a component diagram as the flow", () => {
  const d = document();
  d.flow.diagram = {
    kind: "component",
    title: "c",
    nodes: [{ id: "a", label: "A", shape: "component", source: { file: "src/cart.ts" } }],
    edges: [],
  };
  exit1(
    draft(d),
    /^draft: document\.flow\.diagram\.kind: the flow is a sequence diagram, not component\n/,
  );
});

test("exit 1: a step that names a participant that does not exist", () => {
  const d = document();
  d.flow.diagram.steps[0].message.to = "ghost";
  exit1(
    draft(d),
    /^draft: document\.flow\.diagram\.steps\[0\]\.message\.to: no participant ghost\n/,
  );
});

test("exit 1: a missing file in an entry point", () => {
  const d = document();
  d.entryPoints[0].source = { file: "src/gone.ts" };
  exit1(
    draft(d),
    /^draft: document\.entryPoints\[0\]\.source\.file: src\/gone\.ts does not exist\n/,
  );
});

test("exit 1: no source in the flow's diagram, even when the items have one", () => {
  const d = document();
  delete d.flow.diagram.participants[1].source;
  exit1(
    draft(d),
    /^draft: document\.flow\.diagram: no item says where it is in the code; give at least one a source\n/,
  );
});

test("exit 1: endLine past the end of the file in a gotcha", () => {
  const d = document();
  d.gotchas[0].source = { file: "src/cart.ts", startLine: 1, endLine: 9 };
  exit1(
    draft(d),
    /document\.gotchas\[0\]\.source: endLine 9 is past the end of src\/cart\.ts \(3 lines\)/,
  );
});

test("exit 1: a file outside the project through a link is refused", () => {
  const dir = project();
  const outside = realpathSync(mkdtempSync(join(tmpdir(), "tars-out-")));
  writeFileSync(join(outside, "x.ts"), "x\n");
  mkdirSync(join(dir, "ln"), { recursive: true });
  symlinkSync(join(outside, "x.ts"), join(dir, "ln/x.ts"));
  const d = document();
  d.entryPoints[0].source = { file: "ln/x.ts" };
  exit1(draft(d), /ln\/x\.ts is outside the project/, dir);
});

test("exit 1: a missing subject, text that is not JSON", () => {
  exit1({ document: document() }, /^draft: missing key: subject\n/);
  exit1("{not json", /^draft: not valid JSON: /);
});

test("exit 1: 25 problems give 20 lines and a count", () => {
  const d = document();
  d.flow.diagram.steps = Array.from({ length: 25 }, () => ({
    message: { from: "ghost", to: "cart", text: "x", style: "call" },
  }));
  const err = exit1(draft(d), /\n$/);
  const lines = err.trimEnd().split("\n");
  assert.equal(lines.length, 22);
  assert.equal(lines[20], "draft: … and 5 more");
  assert.equal(lines[21], "document: 25 problems; fix .tars/drafts/explain.json and run again");
});

function exit2(args: string[], cwd: string, expected: RegExp) {
  const r = run(args, cwd);
  assert.equal(r.status, 2, r.stderr);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, expected);
}

test("exit 2: no --draft, an unknown option, --project not a folder", () => {
  const dir = project();
  exit2(["--project", dir], dir, /^document: --draft is required\n$/);
  exit2(
    ["--project", dir, "--draft", DRAFT, "--branch"],
    dir,
    /^document: Unknown option '--branch'/,
  );
  exit2(
    ["--project", join(dir, "nope"), "--draft", DRAFT],
    dir,
    /^document: --project is not a directory: /,
  );
});

test("exit 2: the draft outside .tars/drafts, and a draft that is not there", () => {
  const dir = project();
  write(dir, draft(), "other/explain.json");
  exit2(
    ["--project", dir, "--draft", "other/explain.json"],
    dir,
    /^document: the draft must be inside /,
  );
  assert.ok(existsSync(join(dir, "other/explain.json")));
  exit2(["--project", dir, "--draft", DRAFT], dir, /^document: draft not found: /);
});

test("exit 2: an invalid config, nothing written", () => {
  const dir = project();
  put(dir, ".tars/config.yml", "voice:\n  humor: 150\n");
  write(dir, draft());
  exit2(
    ["--project", dir, "--draft", DRAFT],
    dir,
    /^document: invalid config; \/tars shows the problems\n$/,
  );
  assert.ok(existsSync(join(dir, DRAFT)));
  assert.equal(existsSync(join(dir, ".tars/explain")), false);
});

const GUIDE_DRAFT = ".tars/drafts/onboarding.json";

function guide(): Json {
  return {
    kind: "onboarding",
    title: "Shop web",
    whatItDoes: "A storefront.",
    howToRun: {
      requirements: [],
      commands: [
        {
          command: "npm start",
          text: "Starts it.",
          source: { file: "src/cart.ts", startLine: 1, endLine: 1 },
        },
      ],
    },
    howToTest: { commands: [] },
    architecture: {
      text: "One part.",
      diagram: {
        kind: "component",
        title: "Shop",
        nodes: [{ id: "cart", label: "Cart", shape: "component", source: { file: "src/cart.ts" } }],
        edges: [],
      },
    },
    conventions: [],
    whereToStart: [{ name: "src/cart.ts", text: "The cart.", source: { file: "src/cart.ts" } }],
  };
}

test("a valid guide: saved under .tars/onboarding, json and md, the draft removed", () => {
  const dir = project();
  write(dir, draft(guide(), "shop-web"), GUIDE_DRAFT);
  const r = run(["--project", dir, "--draft", GUIDE_DRAFT], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.kind, "onboarding");
  assert.match(out.base, /^\.tars\/onboarding\/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-shop-web$/);
  assert.ok(out.chat.startsWith("**Onboarding guide saved:** Shop web\n"));
  assert.ok(out.chat.includes(`Guide: \`${out.base}.md\``));
  assert.deepEqual(
    readdirSync(join(dir, ".tars/onboarding"))
      .map((f) => f.split(".").pop())
      .sort(),
    ["json", "md"],
  );
  const saved = JSON.parse(readFileSync(join(dir, `${out.base}.json`), "utf8"));
  assert.deepEqual(validateDocumentFile(saved), []);
  assert.equal(saved.schemaVersion, "1.2");
  assert.deepEqual(saved.sources, ["src/cart.ts"]);
  assert.equal(existsSync(join(dir, GUIDE_DRAFT)), false);
  assert.equal(out.chat, renderOnboardingChat(saved, `${out.base}.md`));
  assert.equal(readFileSync(join(dir, `${out.base}.md`), "utf8"), renderOnboardingMarkdown(saved));
});

test("a guide whose architecture is a sequence diagram is refused and kept; nothing is saved", () => {
  const dir = project();
  const g = guide();
  g.architecture.diagram = document().flow.diagram;
  write(dir, draft(g, "shop-web"), GUIDE_DRAFT);
  const r = run(["--project", dir, "--draft", GUIDE_DRAFT], dir);
  assert.equal(r.status, 1);
  assert.ok(
    r.stderr.includes(
      "draft: document.architecture.diagram.kind: the architecture is a component diagram, not sequence\n",
    ),
  );
  assert.ok(
    r.stderr.endsWith("document: 1 problem; fix .tars/drafts/onboarding.json and run again\n"),
  );
  assert.equal(existsSync(join(dir, GUIDE_DRAFT)), true);
  assert.equal(existsSync(join(dir, ".tars/onboarding")), false);
});

test("a guide that cites a folder is refused", () => {
  const dir = project();
  mkdirSync(join(dir, "src/sub"));
  const g = guide();
  g.whereToStart[0].source = { file: "src/sub" };
  write(dir, draft(g, "shop-web"), GUIDE_DRAFT);
  const r = run(["--project", dir, "--draft", GUIDE_DRAFT], dir);
  assert.equal(r.status, 1);
  assert.ok(
    r.stderr.includes("draft: document.whereToStart[0].source.file: src/sub is not a file\n"),
  );
});

const GRILL_DRAFT = ".tars/drafts/grill.json";

function brainstorm(extra = 0): Json {
  return {
    kind: "brainstorm",
    title: "Coupon codes",
    goal: "Let shoppers use a coupon.",
    decisions: [
      {
        name: "one code",
        text: "One per order.",
        source: { file: "src/cart.ts", startLine: 1, endLine: 2 },
      },
      ...Array.from({ length: extra }, (_, i) => ({ name: `d${i}`, text: "t" })),
    ],
    rejected: [],
    openQuestions: [{ name: "expiry", text: "Recommended: a date." }],
    risks: [],
    nextSteps: [{ name: "write the rules", text: "Start with expiry." }],
  };
}

test("a short brainstorm is shown and not saved: saved false, no base, nothing under .tars/brainstorm, draft gone", () => {
  const dir = project();
  write(dir, draft(brainstorm(), "add coupons"), GRILL_DRAFT);
  const r = run(["--project", dir, "--draft", GRILL_DRAFT], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.kind, "brainstorm");
  assert.equal(out.saved, false);
  assert.equal(out.base, null);
  assert.deepEqual(out.files, []);
  assert.ok(out.chat.startsWith("**Brainstorm:** Coupon codes\n"));
  assert.ok(!out.chat.includes("Brainstorm saved"));
  assert.equal(existsSync(join(dir, ".tars/brainstorm")), false);
  assert.equal(existsSync(join(dir, GRILL_DRAFT)), false);
});

test("--save keeps a short brainstorm: json and md, the short form with the path", () => {
  const dir = project();
  write(dir, draft(brainstorm(), "add coupons"), GRILL_DRAFT);
  const r = run(["--project", dir, "--draft", GRILL_DRAFT, "--save"], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.saved, true);
  assert.match(out.base, /^\.tars\/brainstorm\/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-add-coupons$/);
  assert.deepEqual(
    readdirSync(join(dir, ".tars/brainstorm"))
      .map((f) => f.split(".").pop())
      .sort(),
    ["json", "md"],
  );
  assert.ok(out.chat.startsWith("**Brainstorm saved:** Coupon codes\n"));
  assert.ok(out.chat.includes(`Brainstorm: \`${out.base}.md\``));
  const saved = JSON.parse(readFileSync(join(dir, `${out.base}.json`), "utf8"));
  assert.deepEqual(validateDocumentFile(saved), []);
  assert.equal(saved.schemaVersion, "1.2");
  assert.deepEqual(saved.sources, ["src/cart.ts"]);
  assert.equal(readFileSync(join(dir, `${out.base}.md`), "utf8"), renderBrainstormMarkdown(saved));
  assert.equal(out.chat, renderBrainstormChat(saved, `${out.base}.md`));
});

test("a long brainstorm is saved without --save", () => {
  const dir = project();
  write(dir, draft(brainstorm(18), "big plan"), GRILL_DRAFT);
  const r = run(["--project", dir, "--draft", GRILL_DRAFT], dir);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.saved, true);
  assert.ok(out.chat.startsWith("**Brainstorm saved:**"));
  assert.ok(out.chat.trimEnd().split("\n").length <= 24);
  assert.equal(readdirSync(join(dir, ".tars/brainstorm")).length, 2);
});

test("a refused brainstorm names grill.json and keeps the draft; --save does not change that", () => {
  const dir = project();
  const b = brainstorm();
  b.decisions[0].source = { file: "src/gone.ts" };
  write(dir, draft(b, "add coupons"), GRILL_DRAFT);
  const r = run(["--project", dir, "--draft", GRILL_DRAFT, "--save"], dir);
  assert.equal(r.status, 1);
  assert.ok(
    r.stderr.includes("draft: document.decisions[0].source.file: src/gone.ts does not exist\n"),
  );
  assert.ok(r.stderr.endsWith("document: 1 problem; fix .tars/drafts/grill.json and run again\n"));
  assert.equal(existsSync(join(dir, GRILL_DRAFT)), true);
  assert.equal(existsSync(join(dir, ".tars/brainstorm")), false);
});

test("the other kinds report saved true", () => {
  const dir = project();
  write(dir, draft());
  const out = JSON.parse(run(["--project", dir, "--draft", DRAFT], dir).stdout);
  assert.equal(out.saved, true);
});

test("--save takes no value", () => {
  const dir = project();
  write(dir, draft(brainstorm()), GRILL_DRAFT);
  const r = run(["--project", dir, "--draft", GRILL_DRAFT, "--save=yes"], dir);
  assert.equal(r.status, 2);
  assert.ok(r.stderr.startsWith("document: "));
});
