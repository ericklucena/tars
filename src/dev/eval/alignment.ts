// Scores a review's ticket alignment against a case's expected mismatches (testing.md § Evaluation
// suite, "Alignment scores").
import type { Level, Mismatch, Review } from "../../core/review/types.ts";
import type { EvalCase, ExpectedMismatch } from "./case.ts";
import { SLACK } from "./match.ts";

export interface Ratio {
  n: number;
  d: number;
}

export interface ExpectedScore {
  id: string;
  kind: ExpectedMismatch["kind"];
  file: string;
  summary: string;
  found: number;
}

export interface FalseMismatch {
  run: string;
  id: string;
  kind: Mismatch["kind"];
  file: string;
  title: string;
}

/** One case's alignment over its runs. */
export interface CaseAlignment {
  runs: number;
  /** Runs whose `ticketAlignment` is `checked`. */
  checked: number;
  expected: ExpectedScore[];
  falseMismatches: FalseMismatch[];
}

export interface LevelAlignment {
  level: Level;
  cases: number;
  runs: number;
  checked: Ratio;
  /** Null when no mismatch is expected at this level. */
  recall: Ratio | null;
  falseMismatches: number;
}

const number = (id: string): number => Number(id.replace(/\D/g, ""));

/** Overlap and gap of the mismatch with the entry; `undefined` when they do not match. */
function distance(m: Mismatch, e: ExpectedMismatch): { overlap: number; gap: number } | undefined {
  if (m.kind !== e.kind || m.location?.file !== e.file) return undefined;
  const { startLine: s, endLine: t } = m.location;
  if (s === undefined || t === undefined || e.startLine === undefined || e.endLine === undefined) {
    return { overlap: 0, gap: 0 };
  }
  if (t < e.startLine - SLACK || s > e.endLine + SLACK) return undefined;
  const overlap = Math.max(0, Math.min(t, e.endLine) - Math.max(s, e.startLine) + 1);
  return { overlap, gap: overlap > 0 ? 0 : Math.max(s - e.endLine, e.startLine - t) };
}

/**
 * Pairs a review's mismatches with the expected ones, one to one: entries in case order, each
 * taking the free matching mismatch with the largest overlap, then the smallest gap, then the
 * lowest number. The mismatches left over are false.
 */
export function matchMismatches(
  expected: ExpectedMismatch[],
  mismatches: Mismatch[],
): { matched: ExpectedMismatch[]; falses: Mismatch[] } {
  const free = new Set(mismatches);
  const matched: ExpectedMismatch[] = [];
  for (const e of expected) {
    let best: { m: Mismatch; overlap: number; gap: number } | undefined;
    for (const m of free) {
      const d = distance(m, e);
      if (!d) continue;
      const better =
        !best ||
        d.overlap > best.overlap ||
        (d.overlap === best.overlap &&
          (d.gap < best.gap || (d.gap === best.gap && number(m.id) < number(best.m.id))));
      if (better) best = { m, ...d };
    }
    if (!best) continue;
    free.delete(best.m);
    matched.push(e);
  }
  return { matched, falses: [...free].sort((a, b) => number(a.id) - number(b.id)) };
}

/** The alignment of one case's runs; `null` for a case with no `alignment`. */
export function scoreCaseAlignment(
  c: EvalCase,
  runs: { file: string; review: Review }[],
): CaseAlignment | null {
  if (!c.alignment) return null;
  const expected: ExpectedScore[] = c.alignment.mismatches.map((e) => ({
    id: e.id,
    kind: e.kind,
    file: e.file,
    summary: e.summary,
    found: 0,
  }));
  const out: CaseAlignment = { runs: runs.length, checked: 0, expected, falseMismatches: [] };
  for (const { file, review } of runs) {
    const a = review.ticketAlignment;
    if (a.status !== "checked") continue;
    out.checked++;
    const { matched, falses } = matchMismatches(c.alignment.mismatches, a.mismatches);
    for (const e of matched) (expected.find((x) => x.id === e.id) as ExpectedScore).found++;
    for (const m of falses) {
      out.falseMismatches.push({
        run: file,
        id: m.id,
        kind: m.kind,
        file: m.location?.file ?? "",
        title: m.title,
      });
    }
  }
  return out;
}

/** Pools the cases' alignment by level, `standard` then `deep`; `quick` has none. */
export function alignmentLevels(
  cases: { level: Level; alignment?: CaseAlignment | null }[],
): LevelAlignment[] {
  const out: LevelAlignment[] = [];
  for (const level of ["standard", "deep"] as const) {
    const at = cases.filter((c) => c.level === level && c.alignment);
    if (at.length === 0) continue;
    const recall: Ratio = { n: 0, d: 0 };
    const checked: Ratio = { n: 0, d: 0 };
    let falseMismatches = 0;
    let runs = 0;
    for (const { alignment: a } of at as { alignment: CaseAlignment }[]) {
      runs += a.runs;
      checked.n += a.checked;
      checked.d += a.runs;
      for (const e of a.expected) {
        recall.n += e.found;
        recall.d += a.runs;
      }
      falseMismatches += a.falseMismatches.length;
    }
    out.push({
      level,
      cases: at.length,
      runs,
      checked,
      recall: recall.d === 0 ? null : recall,
      falseMismatches,
    });
  }
  return out;
}

const pct = (r: Ratio): string => `${Math.round((100 * r.n) / r.d)}% (${r.n}/${r.d})`;

/** The report section: one block per level with alignment, nothing without. */
export function alignmentLines(levels: LevelAlignment[]): string[] {
  const out: string[] = [];
  for (const l of levels) {
    out.push(
      "",
      `ticket alignment (${l.level}, ${l.cases} cases, ${l.runs} runs)`,
      `  checked                  ${pct(l.checked)}`,
      `  mismatch recall          ${l.recall === null ? "—" : pct(l.recall)}`,
      `  false mismatches per run ${(l.falseMismatches / l.runs).toFixed(1)}`,
    );
  }
  return out;
}
