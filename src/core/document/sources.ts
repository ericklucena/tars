import { checkSourceRefs, sourcesOf } from "../diagram/sources.ts";
import type { SourceRef } from "../diagram/types.ts";
import type { DraftProblem } from "../review/check.ts";
import type { DocItem, TarsDocument } from "./types.ts";

interface Ref {
  path: string;
  source: SourceRef;
}

const refs = (name: string, items: DocItem[]): Ref[] =>
  items.flatMap((item, i) => (item.source ? [{ path: `${name}[${i}]`, source: item.source }] : []));

/** Every cited place of a document, in document order: entry points, the flow's diagram, dependencies, gotchas. */
export function documentSourceItems(d: TarsDocument): Ref[] {
  return [
    ...refs("entryPoints", d.entryPoints),
    ...sourcesOf(d.flow.diagram).map((s) => ({ path: `flow.diagram.${s.path}`, source: s.source })),
    ...refs("dependencies", d.dependencies),
    ...refs("gotchas", d.gotchas),
  ];
}

/**
 * The checks on the files a document cites, on a document that passed its schema and
 * `checkDocument`: the flow's diagram says where at least one part is in the code, then each
 * cited file exists inside the project and holds the lines. Paths are relative to the document.
 */
export async function checkDocumentSources(d: TarsDocument, root: string): Promise<DraftProblem[]> {
  const out: DraftProblem[] = [];
  if (sourcesOf(d.flow.diagram).length === 0) {
    out.push({
      path: "flow.diagram",
      message: "no item says where it is in the code; give at least one a source",
    });
  }
  return [...out, ...(await checkSourceRefs(documentSourceItems(d), root))];
}
