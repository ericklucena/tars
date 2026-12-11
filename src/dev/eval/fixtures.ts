// Builders for the evaluation tests: reviews made from a vector, and case entries.
import { readFileSync } from "node:fs";
import { SEVERITIES, type Severity } from "../../core/guidelines/rules.ts";
import type { Counts, Finding, Level, Review } from "../../core/review/types.ts";
import type { CaseEntry, EvalCase } from "./case.ts";

const vector = JSON.parse(readFileSync("src/core/review/vectors/standard.json", "utf8")) as Review;

export function finding(
  id: string,
  severity: Severity,
  file: string,
  startLine: number | undefined,
  endLine: number | undefined = startLine,
  over: Partial<Finding> = {},
): Finding {
  const location: Finding["location"] = { file };
  if (startLine !== undefined && endLine !== undefined) {
    Object.assign(location, { startLine, endLine, side: "new" });
  }
  return {
    id,
    severity,
    area: "correctness",
    title: `Finding ${id}`,
    detail: "Detail.",
    location,
    evidence: "x",
    confidence: "high",
    rule: "baseline/general",
    ...over,
  };
}

export function review(findings: Finding[], level: Level = "quick"): Review {
  const counts = Object.fromEntries(SEVERITIES.map((s) => [s, 0])) as Counts;
  for (const f of findings) counts[f.severity]++;
  return {
    ...structuredClone(vector),
    level,
    summary: { headline: "Test.", counts },
    findings,
  };
}

export function entry(
  id: string,
  severity: Severity | undefined,
  file: string,
  startLine: number,
  endLine = startLine,
  over: Partial<CaseEntry> = {},
): CaseEntry {
  const out: CaseEntry = {
    id,
    file,
    startLine,
    endLine,
    side: "new",
    evidence: "x",
    rules: ["baseline/general"],
    summary: `Seed ${id}`,
    ...over,
  };
  if (severity) out.severity = severity;
  return out;
}

export function evalCase(expected: CaseEntry[], acceptable: CaseEntry[] = []): EvalCase {
  return { repo: "r", name: "c", description: "d", deleted: [], expected, acceptable };
}
