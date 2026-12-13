import { checkDiagram } from "../diagram/check.ts";
import type { Diagram, SourceRef } from "../diagram/types.ts";
import type { DraftProblem } from "../review/check.ts";
import type {
  Brainstorm,
  DocCommand,
  DocItem,
  Explanation,
  Onboarding,
  TarsDocument,
} from "./types.ts";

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

function commands(name: string, list: DocCommand[], out: DraftProblem[]): void {
  const seen = new Set<string>();
  for (const [i, c] of list.entries()) {
    lines(c.source, `${name}[${i}].source`, out);
    if (seen.has(c.command))
      out.push({ path: `${name}[${i}].command`, message: `${c.command} is listed twice` });
    seen.add(c.command);
  }
}

/** The diagram is of the kind the document needs, and passes `checkDiagram` when it is. */
function diagramChecks(
  key: string,
  diagram: Diagram,
  expected: Diagram["kind"],
  what: string,
  out: DraftProblem[],
): void {
  if (diagram.kind !== expected) {
    out.push({
      path: `${key}.diagram.kind`,
      message: `the ${what} is a ${expected} diagram, not ${diagram.kind}`,
    });
    return;
  }
  for (const p of checkDiagram(diagram)) {
    out.push({
      path: p.path === "" ? `${key}.diagram` : `${key}.diagram.${p.path}`,
      message: p.message,
    });
  }
}

function checkExplanation(d: Explanation): DraftProblem[] {
  const out: DraftProblem[] = [];
  section("entryPoints", d.entryPoints, out);
  diagramChecks("flow", d.flow.diagram, "sequence", "flow", out);
  section("dependencies", d.dependencies, out);
  section("gotchas", d.gotchas, out);
  return out;
}

function checkOnboarding(d: Onboarding): DraftProblem[] {
  const out: DraftProblem[] = [];
  section("howToRun.requirements", d.howToRun.requirements, out);
  commands("howToRun.commands", d.howToRun.commands, out);
  commands("howToTest.commands", d.howToTest.commands, out);
  diagramChecks("architecture", d.architecture.diagram, "component", "architecture", out);
  section("conventions", d.conventions, out);
  section("whereToStart", d.whereToStart, out);
  return out;
}

function checkBrainstorm(d: Brainstorm): DraftProblem[] {
  const out: DraftProblem[] = [];
  section("decisions", d.decisions, out);
  section("rejected", d.rejected, out);
  section("openQuestions", d.openQuestions, out);
  section("risks", d.risks, out);
  section("nextSteps", d.nextSteps, out);
  return out;
}

/**
 * The checks the schema cannot make, on a document that passed it: the diagram is of the right
 * kind (and passes `checkDiagram`), line ranges are in order, a name or command is listed once per
 * list. Problems come in document order.
 */
export function checkDocument(d: TarsDocument): DraftProblem[] {
  if (d.kind === "explanation") return checkExplanation(d);
  return d.kind === "onboarding" ? checkOnboarding(d) : checkBrainstorm(d);
}
