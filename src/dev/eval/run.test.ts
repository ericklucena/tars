import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { loadCase } from "./case.ts";
import { fakeAgent } from "./fake-agent-setup.ts";
import { loadGapCase } from "./gap-case.ts";
import { marketplaceId } from "./junie.ts";
import { loadMrCase } from "./mr-case.ts";
import { formatFailures, type Manifest, runCase } from "./run.ts";

async function go(
  mode: string,
  timeoutMs = 30_000,
  {
    skill = "review",
    tool = "junie",
    ticket = false,
  }: { skill?: "review" | "mr" | "test-gaps"; tool?: "junie" | "claude"; ticket?: boolean } = {},
) {
  const f = fakeAgent(mode);
  const out = mkdtempSync(join(tmpdir(), "tars-out-"));
  const c =
    skill === "mr"
      ? ticket
        ? await loadMrCase("evals/mr-cases", "java-spring", "ticket-reason")
        : await loadMrCase("evals/mr-cases", "react-vite", "reviews-ui")
      : skill === "test-gaps"
        ? await loadGapCase("evals/gap-cases", "react-vite", "tested")
        : await loadCase("evals/cases", "java-spring", ticket ? "rename-ticket" : "rename");
  // A private TMPDIR, so folders other test files make in parallel are not counted.
  const scratch = mkdtempSync(join(tmpdir(), "tars-scratch-"));
  const saved = { ...process.env };
  Object.assign(process.env, {
    FAKE_JUNIE_RECORD: f.record,
    FAKE_JUNIE_MODE: mode,
    TMPDIR: scratch,
  });
  let r: Awaited<ReturnType<typeof runCase>>;
  try {
    r = await runCase(c, 1, {
      root: resolve("."),
      reposDir: "evals/repos",
      casesDir: { review: "evals/cases", mr: "evals/mr-cases", "test-gaps": "evals/gap-cases" }[
        skill
      ],
      out,
      skill,
      tool,
      command: f.command,
      model: "m",
      effort: "low",
      level: skill === "review" ? "quick" : null,
      timeoutMs,
    });
  } finally {
    process.env = saved;
  }
  assert.deepEqual(readdirSync(scratch), [], "temporary folders removed");
  return { r, out, f };
}

const dir = (out: string) => join(out, "java-spring", "rename");
const gapDir = (out: string) => join(out, "react-vite", "tested");
const mrDir = (out: string) => join(out, "react-vite", "reviews-ui");

test("saved: the review, the log and how Junie was called", async () => {
  const { r, out, f } = await go("save");
  assert.deepEqual({ ...r, seconds: 0 }, { run: 1, outcome: "saved", exitCode: 0, seconds: 0 });
  const review = JSON.parse(readFileSync(join(dir(out), "run-1.json"), "utf8"));
  assert.equal(review.level, "quick");
  assert.match(readFileSync(join(dir(out), "run-1.log"), "utf8"), /fake junie output/);
  const call = JSON.parse(readFileSync(f.record, "utf8").trim());
  assert.deepEqual(call.args.slice(0, 2), ["--trust-project", "--skip-update-check"]);
  assert.equal(call.args[call.args.indexOf("--project") + 1], call.cwd);
  assert.equal(call.args[call.args.indexOf("--model") + 1], "m");
  assert.equal(call.args[call.args.indexOf("--effort") + 1], "low");
  assert.equal(call.args.at(-1), "Use the tars-review skill: quick branch");
  assert.equal(call.trust, "true");
  assert.deepEqual(Object.keys(call.extensions), [marketplaceId(resolve("."))]);
  assert.equal(call.status, "", "the runner's own files leave the working tree clean");
  assert.ok(call.xdg && call.xdg !== process.env.XDG_CONFIG_HOME);
});

test("a case with a ticket: the record is in place and the task says to use it", async () => {
  for (const tool of ["junie", "claude"] as const) {
    const { f } = await go("save", 30_000, { tool, ticket: true });
    const call = JSON.parse(readFileSync(f.record, "utf8").trim());
    assert.deepEqual(call.tickets, ["20261218T000000Z-SHOP-311.json"]);
    assert.match(
      call.args.at(-1),
      /branch\n\nThe ticket is already read: its record is \.tars\/tickets\/20261218T000000Z-SHOP-311\.json\. Use it/,
    );
    assert.equal(call.status, "", "the record does not show in git");
  }
  const plain = await go("save");
  assert.equal(JSON.parse(readFileSync(plain.f.record, "utf8").trim()).tickets, null);
});

test("a nonzero exit code is recorded, not judged", async () => {
  const { r } = await go("exit3");
  assert.equal(r.outcome, "saved");
  assert.equal(r.exitCode, 3);
});

test("no review, two reviews, timeout", async () => {
  assert.equal((await go("none")).r.outcome, "no-review");
  const two = await go("two");
  assert.equal(two.r.outcome, "several-reviews");
  assert.equal(existsSync(join(dir(two.out), "run-1.json")), false);
  const slow = await go("sleep", 300);
  assert.equal(slow.r.outcome, "timeout");
});

test("review through Claude Code: the command, no Junie files, a clean tree", async () => {
  const { r, out, f } = await go("save", 30_000, { tool: "claude" });
  assert.equal(r.outcome, "saved");
  assert.ok(existsSync(join(dir(out), "run-1.json")));
  const call = JSON.parse(readFileSync(f.record, "utf8").trim());
  assert.equal(call.args[0], "-p");
  assert.equal(call.args.at(-1), "/tars:tars-review quick branch");
  assert.equal(call.args[call.args.indexOf("--plugin-dir") + 1], resolve("extensions/tars"));
  assert.equal(call.extensions, null);
  assert.equal(call.status, "");
});

test("mr through Junie: the task, the description and its Markdown", async () => {
  const { r, out, f } = await go("mr", 30_000, { skill: "mr" });
  assert.equal(r.outcome, "saved");
  assert.ok(existsSync(join(mrDir(out), "run-1.json")));
  assert.match(readFileSync(join(mrDir(out), "run-1.md"), "utf8"), /^## Summary/m);
  const call = JSON.parse(readFileSync(f.record, "utf8").trim());
  assert.equal(call.args.at(-1), "Use the tars-mr-describe skill: branch");
  assert.equal(call.status, "", "the builder's .tars/ ignores itself, no Junie files");
});

test("mr through Claude Code", async () => {
  const { r, out, f } = await go("mr", 30_000, { skill: "mr", tool: "claude" });
  assert.equal(r.outcome, "saved");
  assert.ok(existsSync(join(mrDir(out), "run-1.md")));
  const call = JSON.parse(readFileSync(f.record, "utf8").trim());
  assert.equal(call.args.at(-1), "/tars:tars-mr-describe branch");
});

test("mr outcomes: two descriptions, JSON only, none, a review is not one, timeout", async () => {
  const two = await go("mr-two", 30_000, { skill: "mr" });
  assert.equal(two.r.outcome, "several-descriptions");
  assert.equal(existsSync(join(mrDir(two.out), "run-1.json")), false);
  const nomd = await go("mr-nomd", 30_000, { skill: "mr" });
  assert.equal(nomd.r.outcome, "saved");
  assert.ok(existsSync(join(mrDir(nomd.out), "run-1.json")));
  assert.equal(existsSync(join(mrDir(nomd.out), "run-1.md")), false);
  assert.equal((await go("none", 30_000, { skill: "mr" })).r.outcome, "no-description");
  assert.equal((await go("save", 30_000, { skill: "mr" })).r.outcome, "no-description");
  assert.equal((await go("sleep", 300, { skill: "mr" })).r.outcome, "timeout");
});

test("formatFailures lists every run that saved no review", () => {
  const m = {
    cases: [
      {
        repo: "r",
        case: "a",
        runs: [
          { run: 1, outcome: "saved" },
          { run: 2, outcome: "timeout" },
        ],
      },
    ],
  } as Manifest;
  assert.equal(formatFailures(m), "failed runs: 1 of 2\n  r/a run-2: timeout\n");
});

test("the answer file: the scrubbed final answer, only when there is one", async () => {
  const claude = await go("answer", 30_000, { tool: "claude" });
  const text = readFileSync(join(dir(claude.out), "run-1.answer.txt"), "utf8");
  assert.match(text, /<project>\/\.tars\/x\.md/);
  assert.doesNotMatch(text, /tars-eval-/);
  const junie = await go("answer");
  assert.equal(
    readFileSync(join(dir(junie.out), "run-1.answer.txt"), "utf8"),
    "Done in <project>/.tars/x.md\n",
  );
  const plain = await go("save");
  assert.equal(existsSync(join(dir(plain.out), "run-1.answer.txt")), false);
  const slow = await go("sleep", 1_000);
  assert.equal(slow.r.outcome, "timeout");
  assert.equal(existsSync(join(dir(slow.out), "run-1.answer.txt")), false);
});

test("test gaps through Junie and Claude Code: the task, the report and its Markdown", async () => {
  const junie = await go("gaps", 30_000, { skill: "test-gaps" });
  assert.equal(junie.r.outcome, "saved");
  assert.ok(existsSync(join(gapDir(junie.out), "run-1.json")));
  assert.ok(existsSync(join(gapDir(junie.out), "run-1.md")));
  const call = JSON.parse(readFileSync(junie.f.record, "utf8").trim());
  assert.equal(call.args.at(-1), "Use the tars-test-gaps skill: branch");
  const claude = await go("gaps", 30_000, { skill: "test-gaps", tool: "claude" });
  assert.equal(claude.r.outcome, "saved");
  const cc = JSON.parse(readFileSync(claude.f.record, "utf8").trim());
  assert.equal(cc.args.at(-1), "/tars:tars-test-gaps branch");
});

test("test gap outcomes: two reports, none, a review is not one, timeout", async () => {
  const two = await go("gaps-two", 30_000, { skill: "test-gaps" });
  assert.equal(two.r.outcome, "several-reports");
  assert.equal(existsSync(join(gapDir(two.out), "run-1.json")), false);
  assert.equal((await go("none", 30_000, { skill: "test-gaps" })).r.outcome, "no-report");
  assert.equal((await go("save", 30_000, { skill: "test-gaps" })).r.outcome, "no-report");
  assert.equal((await go("sleep", 300, { skill: "test-gaps" })).r.outcome, "timeout");
});
