import { checkSourceRefs, sourcesOf } from "../diagram/sources.ts";
import type { SourceRef } from "../diagram/types.ts";
import type { DraftProblem } from "../review/check.ts";
import {
  DIAGRAM_KEY,
  type DocCommand,
  type DocItem,
  documentDiagram,
  type TarsDocument,
} from "./types.ts";

interface Ref {
  path: string;
  source: SourceRef;
}

const refs = (name: string, items: (DocItem | DocCommand)[]): Ref[] =>
  items.flatMap((item, i) => (item.source ? [{ path: `${name}[${i}]`, source: item.source }] : []));

/** The diagram's cited parts, with the path of the diagram in the document. */
function diagramRefs(d: TarsDocument): Ref[] {
  const key = DIAGRAM_KEY[d.kind];
  const diagram = documentDiagram(d);
  if (key === undefined || diagram === undefined) return [];
  return sourcesOf(diagram).map((s) => ({
    path: `${key}.diagram.${s.path}`,
    source: s.source,
  }));
}

/**
 * Every cited place of a document, in document order. An explanation: entry points, the flow's
 * diagram, dependencies, gotchas. A guide: requirements, run commands, test commands, the
 * architecture's diagram, conventions, where to start.
 */
export function documentSourceItems(d: TarsDocument): Ref[] {
  if (d.kind === "explanation") {
    return [
      ...refs("entryPoints", d.entryPoints),
      ...diagramRefs(d),
      ...refs("dependencies", d.dependencies),
      ...refs("gotchas", d.gotchas),
    ];
  }
  if (d.kind === "brainstorm") {
    return [
      ...refs("decisions", d.decisions),
      ...refs("rejected", d.rejected),
      ...refs("openQuestions", d.openQuestions),
      ...refs("risks", d.risks),
      ...refs("nextSteps", d.nextSteps),
    ];
  }
  return [
    ...refs("howToRun.requirements", d.howToRun.requirements),
    ...refs("howToRun.commands", d.howToRun.commands),
    ...refs("howToTest.commands", d.howToTest.commands),
    ...diagramRefs(d),
    ...refs("conventions", d.conventions),
    ...refs("whereToStart", d.whereToStart),
  ];
}

/**
 * The checks on the files a document cites, on a document that passed its schema and
 * `checkDocument`: the diagram says where at least one part is in the code, then each cited file
 * exists inside the project and holds the lines. Paths are relative to the document.
 */
export async function checkDocumentSources(d: TarsDocument, root: string): Promise<DraftProblem[]> {
  const out: DraftProblem[] = [];
  const diagram = documentDiagram(d);
  if (diagram !== undefined && sourcesOf(diagram).length === 0) {
    out.push({
      path: `${DIAGRAM_KEY[d.kind]}.diagram`,
      message: "no item says where it is in the code; give at least one a source",
    });
  }
  return [...out, ...(await checkSourceRefs(documentSourceItems(d), root))];
}
