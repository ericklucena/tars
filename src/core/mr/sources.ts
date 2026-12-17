import { checkSourceRefs, sourcesOf } from "../diagram/sources.ts";
import type { Diagram } from "../diagram/types.ts";
import type { DraftProblem } from "../review/check.ts";
import type { Target } from "../target/resolve.ts";
import type { MrDraft } from "./draft.ts";

/**
 * The checks on the files the description's diagrams cite, on a draft that passed its schema and
 * `checkMrDraft`. The approach's diagram says where at least one part is, and each of its files is
 * read in the project. The before diagram may cite code the change removed or moved: a changed
 * file of the target is taken as it is, and any other file is read like the approach's. The
 * deployment diagram is checked like the approach's: a dropped table cites its migration file.
 */
export async function checkMrSources(
  draft: MrDraft,
  target: Pick<Target, "files">,
  root: string,
): Promise<DraftProblem[]> {
  const { approach, before, deployment } = draft.diagrams ?? {};
  const out: DraftProblem[] = [];
  const items: { path: string; source: { file: string; startLine?: number; endLine?: number } }[] =
    [];
  const sourced = (key: "approach" | "deployment", d: Diagram) => {
    const cited = sourcesOf(d);
    if (cited.length === 0) {
      out.push({
        path: `diagrams.${key}`,
        message: "no item says where it is in the code; give at least one a source",
      });
    }
    return cited.map((s) => ({ path: `diagrams.${key}.${s.path}`, source: s.source }));
  };
  if (approach) items.push(...sourced("approach", approach));
  const late = deployment ? sourced("deployment", deployment) : [];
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
  items.push(...late);
  return [...out, ...(await checkSourceRefs(items, root))];
}
