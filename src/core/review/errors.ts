import type { ErrorObject } from "ajv";
import type { DraftProblem } from "./check.ts";
import { suggestRuleRef } from "./rule-ref.ts";

const MAX_LINES = 20;
const MAX_VALUE = 40;

/** `/findings/2/location/side` as `findings[2].location.side`. */
export function pathOf(pointer: string): string {
  let out = "";
  for (const part of pointer.split("/").slice(1)) {
    const key = part.replace(/~1/g, "/").replace(/~0/g, "~");
    out += /^\d+$/.test(key) ? `[${key}]` : out === "" ? key : `.${key}`;
  }
  return out;
}

function show(value: unknown): string {
  const text = typeof value === "string" ? value : (JSON.stringify(value) ?? String(value));
  return text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE)}…` : text;
}

function message(e: ErrorObject): string {
  const p = e.params as Record<string, unknown>;
  switch (e.keyword) {
    case "required":
      return `missing key: ${p.missingProperty}`;
    case "additionalProperties":
      return `unknown key: ${p.additionalProperty}`;
    case "enum":
      return `must be one of ${(p.allowedValues as unknown[]).join(", ")} (got ${show(e.data)})`;
    case "dependentRequired":
      return "startLine, endLine and side go together";
    case "pattern":
      if (e.instancePath.endsWith("/rule")) {
        const guess = typeof e.data === "string" ? suggestRuleRef(e.data) : undefined;
        const hint = guess ? `write ${guess}` : "use <folder>/<area>#<id>";
        return `not a rule reference: ${show(e.data)} (${hint}, baseline/general or project:<source id>)`;
      }
      return `${e.message} (got ${show(e.data)})`;
    default:
      return e.message ?? "is invalid";
  }
}

/**
 * Ajv errors as one problem per place: an `if`/`then` gives several errors for one cause, so
 * the `if` itself is dropped and a repeated path and message is kept once.
 */
export function schemaProblems(errors: ErrorObject[]): DraftProblem[] {
  const out: DraftProblem[] = [];
  const seen = new Set<string>();
  for (const e of errors) {
    if (e.keyword === "if") continue;
    const problem = { path: pathOf(e.instancePath), message: message(e) };
    const key = `${problem.path}\n${problem.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(problem);
  }
  return out;
}

/** The text for stderr: one `draft:` line each, at most 20, then the summary line. */
export function formatProblems(
  problems: DraftProblem[],
  draftPath: string,
  script = "review",
): string {
  const lines = problems
    .slice(0, MAX_LINES)
    .map((p) => `draft: ${p.path === "" ? "" : `${p.path}: `}${p.message}`);
  if (problems.length > MAX_LINES) lines.push(`draft: … and ${problems.length - MAX_LINES} more`);
  const n = problems.length;
  lines.push(`${script}: ${n} ${n === 1 ? "problem" : "problems"}; fix ${draftPath} and run again`);
  return `${lines.join("\n")}\n`;
}
