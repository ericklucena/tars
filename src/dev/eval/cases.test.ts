import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { GENERAL_REF, parseRuleFile } from "../../core/guidelines/rules.ts";
import { missingPiece } from "../../core/review/evidence.ts";
import { parseFindingRuleRef } from "../../core/review/rule-ref.ts";
import { gitSource } from "../../core/review/source.ts";
import { resolveTarget } from "../../core/target/resolve.ts";
import { sh } from "../../core/target/test-repo.ts";
import { type CaseEntry, listCases, loadCase } from "./case.ts";
import { buildCaseRepo } from "./repo.ts";

const REPOS = "evals/repos";
const CASES = "evals/cases";
const PROFILES = "extensions/tars/profiles";

async function ruleExists(ref: string): Promise<boolean> {
  const parsed = parseFindingRuleRef(ref);
  if (parsed?.kind !== "profile") return false;
  if (parsed.id === undefined) return ref === GENERAL_REF;
  const text = await readFile(join(PROFILES, parsed.folder, `${parsed.area}.md`), "utf8").catch(
    () => undefined,
  );
  if (text === undefined) return false;
  return parseRuleFile(text).file?.rules.some((r) => r.id === parsed.id) ?? false;
}

const cases = await listCases(CASES);

test("each repository has seeded cases and a clean one", async () => {
  for (const repo of ["java-spring", "react-vite"]) {
    const loaded = await Promise.all(
      cases.filter((c) => c.repo === repo).map((c) => loadCase(CASES, c.repo, c.name)),
    );
    assert.ok(
      loaded.some((c) => c.expected.length > 0),
      `${repo}: no seeded case`,
    );
    assert.ok(
      loaded.some((c) => c.expected.length === 0),
      `${repo}: no clean case`,
    );
  }
});

for (const { repo, name } of cases) {
  test(`case ${repo}/${name}: entries point at the code they describe`, async () => {
    const c = await loadCase(CASES, repo, name);
    const { dir, ticketFile } = await buildCaseRepo(c, { reposDir: REPOS, casesDir: CASES });
    try {
      const target = await resolveTarget({ root: dir, kind: "branch", base: "main" });
      assert.ok(target.files.length > 0, "the branch changes nothing");
      const source = gitSource(target);
      for (const path of c.deleted) {
        assert.ok(existsSync(join(REPOS, repo, path)), `deleted path not in the base: ${path}`);
      }
      if (c.ticket) {
        assert.ok(ticketFile !== null && existsSync(join(dir, ticketFile)), "no placed record");
        assert.equal(sh(dir, "status", "--porcelain"), "", "the placed record shows in git");
      } else {
        assert.equal(ticketFile, null);
      }
      for (const m of c.alignment?.mismatches ?? []) {
        const at = `${m.id} (${m.file})`;
        assert.ok(
          target.files.some((f) => f.path === m.file),
          `${at}: not a changed file`,
        );
        if (m.endLine !== undefined) {
          const lines = (await source.text(m.file, "new"))?.split("\n").length ?? 0;
          assert.ok(m.endLine <= lines, `${at}: line ${m.endLine} is past the end`);
        }
      }
      for (const e of [...c.expected, ...c.acceptable] as CaseEntry[]) {
        const at = `${e.id} (${e.file})`;
        const file = target.files.find((f) => f.path === e.file);
        assert.ok(file, `${at}: not a changed file`);
        const hunks = await source.hunks(file);
        const inside = hunks.some((h) =>
          e.side === "new"
            ? e.startLine >= h.newStart && e.endLine <= h.newStart + h.newLines - 1
            : e.startLine >= h.oldStart && e.endLine <= h.oldStart + h.oldLines - 1,
        );
        assert.ok(inside, `${at}: lines ${e.startLine}-${e.endLine} are not inside one hunk`);
        const text = await source.text(e.file, e.side);
        assert.ok(text !== null, `${at}: no file on the ${e.side} side`);
        const piece = text
          .split("\n")
          .slice(e.startLine - 1, e.endLine)
          .join("\n");
        assert.equal(
          missingPiece(e.evidence, piece),
          undefined,
          `${at}: evidence not in the lines`,
        );
        for (const rule of e.rules)
          assert.ok(await ruleExists(rule), `${at}: no such rule ${rule}`);
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
}

test("the ticket cases: one meets its ticket, one misses it", async () => {
  const loaded = await Promise.all(cases.map(async (c) => loadCase(CASES, c.repo, c.name)));
  const withTicket = loaded.filter((c) => c.alignment);
  assert.ok(
    withTicket.some((c) => c.alignment?.mismatches.length === 0),
    "no clean ticket case",
  );
  assert.ok(
    withTicket.some((c) => (c.alignment?.mismatches.length ?? 0) > 0),
    "no ticket case with a mismatch",
  );
});

test("two builds of a case give the same commits", async () => {
  const first = cases[0];
  assert.ok(first);
  const c = await loadCase(CASES, first.repo, first.name);
  const heads: string[] = [];
  for (let i = 0; i < 2; i++) {
    const { dir } = await buildCaseRepo(c, { reposDir: REPOS, casesDir: CASES });
    heads.push(sh(dir, "rev-parse", "HEAD"));
    await rm(dir, { recursive: true, force: true });
  }
  assert.equal(heads[0], heads[1]);
});
