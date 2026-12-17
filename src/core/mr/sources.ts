import { checkSourceRefs, sourcesOf } from "../diagram/sources.ts";
import type { DraftProblem } from "../review/check.ts";
import type { Target } from "../target/resolve.ts";
import type { MrDraft } from "./draft.ts";

/**
 * The checks on the files the description's diagrams cite, on a draft that passed its schema and
 * `checkMrDraft`. The approach's diagram says where at least one part is, and each of its files is
 * read in the project. The before diagram may cite code the change removed or moved: a changed
 * file of the target is taken as it is, and any other file is read like the approach's.
 */
export async function checkMrSources(
  draft: MrDraft,
  target: Pick<Target, "files">,
  root: string,
): Promise<DraftProblem[]> {
  const { approach, before } = draft.diagrams ?? {};
  const out: DraftProblem[] = [];
  const items: { path: string; source: { file: string; startLine?: number; endLine?: number } }[] =
    [];
  if (approach) {
    const cited = sourcesOf(approach);
    if (cited.length === 0) {
      out.push({
        path: "diagrams.approach",
        message: "no item says where it is in the code; give at least one a source",
      });
    }
    items.push(...cited.map((s) => ({ path: `diagrams.approach.${s.path}`, source: s.source })));
  }
  if (before) {
    // a renamed file counts by its old path too: the before shows the code where it was
    const changed = new Set(
      target.files.flatMap((f) => (f.oldPath ? [f.path, f.oldPath] : [f.path])),
    );
    for (const s of sourcesOf(before)) {
      if (!changed.has(s.source.file)) {
        items.push({ path: `diagrams.before.${s.path}`, source: s.source });
      }
    }
  }
  return [...out, ...(await checkSourceRefs(items, root))];
}
