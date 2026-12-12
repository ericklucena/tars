import { type DraftProblem, notReviewedProblems, placeProblems } from "../review/check.ts";
import type { CodeSource } from "../review/source.ts";
import type { NotReviewed } from "../review/types.ts";
import type { Target } from "../target/resolve.ts";
import type { TestGapsDraft } from "./draft.ts";

/**
 * The checks a schema cannot express. Run on a draft that passed its schema. A gap may be in any
 * file of the project, changed or not; `scope` is what the review scope leaves out.
 */
export async function checkTestGapsDraft(
  draft: TestGapsDraft,
  target: Target,
  scope: NotReviewed[],
  source: CodeSource,
): Promise<DraftProblem[]> {
  const files = new Map(target.files.map((f) => [f.path, f]));
  const scoped = new Map(scope.map((n) => [n.path, n]));
  const notExamined = new Set([...scoped.keys(), ...(draft.notReviewed ?? []).map((n) => n.path)]);
  const out: DraftProblem[] = [];

  for (const [i, g] of draft.gaps.entries()) {
    const at = `gaps[${i}]`;
    const { file } = g.location;
    out.push(
      ...(await placeProblems(
        { ...g.location, evidence: g.evidence },
        { file: `${at}.location.file`, lines: `${at}.location`, evidence: `${at}.evidence` },
        source,
      )),
    );
    if (notExamined.has(file) || files.get(file)?.binary === true) {
      out.push({ path: `${at}.location.file`, message: `${file} is listed as not examined` });
    }
    for (const [j, e] of g.existing.entries()) {
      if ((await source.text(e.file, "new")) === null) {
        out.push({
          path: `${at}.existing[${j}].file`,
          message: `${e.file} does not exist in this version`,
        });
      }
    }
  }
  out.push(...notReviewedProblems(draft.notReviewed ?? [], files, scoped));
  return out;
}
