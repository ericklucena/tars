import { checkDiagram } from "../diagram/check.ts";
import type { SourceRef } from "../diagram/types.ts";
import type { DraftProblem } from "../review/check.ts";
import type { DocItem, TarsDocument } from "./types.ts";

function lines(source: SourceRef | undefined, path: string, out: DraftProblem[]): void {
  if (
    source?.startLine !== undefined &&
    source.endLine !== undefined &&
    source.startLine > source.endLine
  ) {
    out.push({
      path,
      message: `startLine ${source.startLine} is after endLine ${source.endLine}`,
    });
  }
}

function section(name: string, items: DocItem[], out: DraftProblem[]): void {
  const seen = new Set<string>();
  for (const [i, item] of items.entries()) {
    lines(item.source, `${name}[${i}].source`, out);
    if (seen.has(item.name))
      out.push({ path: `${name}[${i}].name`, message: `${item.name} is listed twice` });
    seen.add(item.name);
  }
}

/**
 * The checks the schema cannot make, on a document that passed it: the flow is a sequence diagram
 * (and passes `checkDiagram`), line ranges are in order, a name is listed once per section.
 * Problems come in document order.
 */
export function checkDocument(d: TarsDocument): DraftProblem[] {
  const out: DraftProblem[] = [];
  section("entryPoints", d.entryPoints, out);
  const diagram = d.flow.diagram;
  if (diagram.kind !== "sequence") {
    out.push({
      path: "flow.diagram.kind",
      message: `the flow is a sequence diagram, not ${diagram.kind}`,
    });
  } else {
    for (const p of checkDiagram(diagram)) {
      out.push({
        path: p.path === "" ? "flow.diagram" : `flow.diagram.${p.path}`,
        message: p.message,
      });
    }
  }
  section("dependencies", d.dependencies, out);
  section("gotchas", d.gotchas, out);
  return out;
}
