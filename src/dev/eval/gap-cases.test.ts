import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { test } from "node:test";
import { missingPiece } from "../../core/review/evidence.ts";
import { gitSource } from "../../core/review/source.ts";
import { resolveTarget } from "../../core/target/resolve.ts";
import { listCases } from "./case.ts";
import { loadGapCase } from "./gap-case.ts";
import { buildCaseRepo } from "./repo.ts";

const REPOS = "evals/repos";
const CASES = "evals/gap-cases";

const cases = await listCases(CASES);

test("each repository has a case with seeded gaps and one without", async () => {
  for (const repo of ["java-spring", "react-vite"]) {
    const loaded = await Promise.all(
      cases.filter((c) => c.repo === repo).map((c) => loadGapCase(CASES, c.repo, c.name)),
    );
    assert.ok(
      loaded.some((c) => c.expected.length > 0),
      `${repo}: no seeded case`,
    );
    assert.ok(
      loaded.some((c) => c.expected.length === 0),
      `${repo}: no case without gaps`,
    );
  }
});

for (const { repo, name } of cases) {
  test(`gap case ${repo}/${name}: entries point at the code they describe`, async () => {
    const c = await loadGapCase(CASES, repo, name);
    const { dir } = await buildCaseRepo(c, { reposDir: REPOS, casesDir: CASES });
    try {
      const target = await resolveTarget({ root: dir, kind: "branch", base: "main" });
      assert.ok(target.files.length > 0, "the branch changes nothing");
      const source = gitSource(target);
      for (const e of [...c.expected, ...c.notGaps]) {
        const at = `${e.id} (${e.file})`;
        const text = await source.text(e.file, "new");
        assert.ok(text !== null, `${at}: no such file on the branch`);
        if (e.startLine === undefined || e.endLine === undefined || e.evidence === undefined)
          continue;
        const all = text.split("\n");
        assert.ok(e.endLine <= all.length, `${at}: endLine is past the end of the file`);
        const piece = all.slice(e.startLine - 1, e.endLine).join("\n");
        assert.equal(
          missingPiece(e.evidence, piece),
          undefined,
          `${at}: evidence not in the lines`,
        );
      }
      for (const e of c.expected) {
        for (const t of e.testFiles) {
          // a suggested test goes in an existing test file or a new one next to the stack's convention
          assert.match(t, /test|Test/, `${e.id}: ${t} does not look like a test file`);
        }
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
}
