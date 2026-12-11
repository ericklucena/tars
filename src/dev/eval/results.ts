// Reads saved reviews from a results folder and scores them (shared by eval-score and eval-run).
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { formatProblems } from "../../core/review/errors.ts";
import type { Review } from "../../core/review/types.ts";
import { validateReview } from "../../core/review/validate.ts";
import { listCases, loadCase } from "./case.ts";
import { type CaseScore, type Run, scoreCase } from "./score.ts";

/** A problem with how a dev tool was called or with its inputs; the message is the first line of stderr. */
export class UsageError extends Error {}

const exists = (path: string): Promise<boolean> =>
  stat(path).then(
    () => true,
    () => false,
  );

async function readRuns(dir: string): Promise<Run[]> {
  const names = (await readdir(dir)).filter((n) => n.endsWith(".json")).sort();
  const runs: Run[] = [];
  for (const name of names) {
    const file = join(dir, name);
    let value: unknown;
    try {
      value = JSON.parse(await readFile(file, "utf8"));
    } catch {
      throw new UsageError(`${file}: not a valid review: not valid JSON`);
    }
    const problems = validateReview(value);
    if (problems.length > 0) {
      const first = (formatProblems(problems, file).split("\n")[0] ?? "").replace(/^draft: /, "");
      throw new UsageError(`${file}: not a valid review: ${first}`);
    }
    runs.push({ file: name, review: value as Review });
  }
  return runs;
}

/** Scores every case folder in `results` against `casesDir`; see testing.md § The scorer. */
export async function scoreResults(results: string, casesDir: string): Promise<CaseScore[]> {
  if (!(await exists(results))) throw new UsageError(`${results}: no such folder`);
  const out: CaseScore[] = [];
  for (const { repo, name } of await listCases(results)) {
    const runs = await readRuns(join(results, repo, name));
    if (runs.length === 0) continue;
    if (!(await exists(join(casesDir, repo, name, "case.json")))) {
      throw new UsageError(`${repo}/${name}: no case.json in ${join(casesDir, repo, name)}`);
    }
    const levels = [...new Set(runs.map((r) => r.review.level))];
    if (levels.length > 1) {
      throw new UsageError(
        `${repo}/${name}: reviews at more than one level (${levels.join(", ")})`,
      );
    }
    out.push(scoreCase(await loadCase(casesDir, repo, name), runs));
  }
  if (out.length === 0) throw new UsageError(`${results}: no review found`);
  return out;
}
