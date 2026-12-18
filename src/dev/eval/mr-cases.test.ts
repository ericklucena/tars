import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { loadContext } from "../../core/context.ts";
import type { MrDraft } from "../../core/mr/draft.ts";
import { mrForm } from "../../core/mr/form.ts";
import { latestReview } from "../../core/review/latest.ts";
import { resolveTarget } from "../../core/target/resolve.ts";
import { ticketOf } from "../../core/ticket.ts";
import { listCases } from "./case.ts";
import { loadMrCase, type MrCase } from "./mr-case.ts";
import { buildMrCaseRepo } from "./mr-repo.ts";

const REPOS = "evals/repos";
const CASES = "evals/mr-cases";
const profilesDir = fileURLToPath(new URL("../../../extensions/tars/profiles/", import.meta.url));

const cases = await listCases(CASES);

/** A draft with nothing the full form alone shows: its form is the size's. */
const BARE: MrDraft = {
  title: { type: "fix", summary: "x" },
  summary: "x",
  approach: "x",
  reviewerGuide: { start: [], focus: [] },
  testing: { evidence: [] },
  risk: { level: "low", reason: "x", rollback: "x" },
};

/** Something the case expects that only the full form can hold. */
const forcesFull = (c: MrCase): boolean =>
  c.review !== null ||
  c.expect.deployment === true ||
  c.expect.screenshots === true ||
  Object.values(c.expect.diagrams ?? {}).includes(true);

test("each repository has MR cases", () => {
  for (const repo of ["java-spring", "react-vite"]) {
    assert.ok(
      cases.some((c) => c.repo === repo),
      `${repo}: no MR case`,
    );
  }
});

for (const { repo, name } of cases) {
  test(`MR case ${repo}/${name}: the branch matches what the case expects`, async () => {
    const c = await loadMrCase(CASES, repo, name);
    const { dir, heads, ticketFile } = await buildMrCaseRepo(c, {
      reposDir: REPOS,
      casesDir: CASES,
    });
    try {
      assert.equal(ticketFile !== null, c.ticket !== null && c.ticket !== undefined);
      if (ticketFile !== null) assert.ok(existsSync(join(dir, ticketFile)), "no placed record");
      assert.equal(heads.length, c.commits.length);
      const target = await resolveTarget({ root: dir, kind: "branch" });
      assert.equal(target.branch, c.branch);
      assert.equal(target.commits.length, c.commits.length);
      assert.deepEqual(
        target.commits.map((x) => x.subject),
        c.commits.map((x) => x.message),
      );
      const changed = new Set(target.files.map((f) => f.path));
      for (const file of c.expect.tests) assert.ok(changed.has(file), `not changed: ${file}`);

      const ctx = await loadContext({ root: dir, cwd: dir, home: dir, env: {}, profilesDir });
      assert.ok(ctx.ok, "the case's config is valid");
      const ticket = ticketOf(target, ctx.config.tracker);
      assert.deepEqual(
        ticket === null ? null : { key: ticket.key, from: ticket.from, others: ticket.others },
        c.expect.ticket,
      );

      // the expected form is one the script can choose
      const bySize = mrForm(BARE, target.files, ctx.config.review.ignore);
      if (c.expect.form === "short") {
        assert.equal(bySize, "short", "the change is too large for the short form");
        assert.ok(!forcesFull(c), "the case expects something only the full form holds");
      }
      if (c.expect.form === "full") {
        assert.ok(bySize === "full" || forcesFull(c), "nothing forces the full form");
      }
      if (c.expect.diagrams?.deployment === true) {
        assert.ok(
          target.files.some((f) => f.path.endsWith(".sql")),
          "a deployment diagram needs a changed migration",
        );
      }

      const review = await latestReview(dir, target);
      if (c.review === null) assert.equal(review, null);
      else assert.ok(review !== null && review.open.major + review.open.blocker > 0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
}

test("building a case twice gives the same commits", async () => {
  const first = cases[0];
  assert.ok(first);
  const c = await loadMrCase(CASES, first.repo, first.name);
  const a = await buildMrCaseRepo(c, { reposDir: REPOS, casesDir: CASES });
  const b = await buildMrCaseRepo(c, { reposDir: REPOS, casesDir: CASES });
  try {
    assert.deepEqual(a.heads, b.heads);
  } finally {
    await rm(a.dir, { recursive: true, force: true });
    await rm(b.dir, { recursive: true, force: true });
  }
});
