import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { loadCase } from "./case.ts";
import { fakeJunie } from "./fake-junie-setup.ts";
import { marketplaceId } from "./junie.ts";
import { formatFailures, type Manifest, runCase } from "./run.ts";

async function go(mode: string, timeoutMs = 30_000) {
  const f = fakeJunie(mode);
  const out = mkdtempSync(join(tmpdir(), "tars-out-"));
  const c = await loadCase("evals/cases", "java-spring", "rename");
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
      casesDir: "evals/cases",
      out,
      junie: f.command,
      model: "m",
      effort: "low",
      level: "quick",
      timeoutMs,
    });
  } finally {
    process.env = saved;
  }
  assert.deepEqual(readdirSync(scratch), [], "temporary folders removed");
  return { r, out, f };
}

const dir = (out: string) => join(out, "java-spring", "rename");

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
  assert.equal(call.args.at(-1), "Use the tars-code-review skill: quick branch");
  assert.equal(call.trust, "true");
  assert.deepEqual(Object.keys(call.extensions), [marketplaceId(resolve("."))]);
  assert.equal(call.status, "", "the runner's own files leave the working tree clean");
  assert.ok(call.xdg && call.xdg !== process.env.XDG_CONFIG_HOME);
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
