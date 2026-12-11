import { SEVERITIES } from "../../core/guidelines/rules.ts";
import type { Finding, Review } from "../../core/review/types.ts";
import type { CaseEntry, EvalCase } from "./case.ts";

/** Lines of slack on each side of a seed's lines. */
export const SLACK = 3;
/** Severities may differ by this many steps (blocker, major, minor, nit). */
export const SEVERITY_STEPS = 1;

export interface Pair {
  entry: CaseEntry;
  finding: Finding;
}

export interface RunMatch {
  /** Findings that matched a seed, in case order. */
  matched: Pair[];
  /** Findings that matched an `acceptable` entry: neither recall nor a false positive. */
  acceptable: Pair[];
  /** Findings that would match an entry that another finding already took. */
  duplicates: Finding[];
  /** Findings that match no entry. */
  falsePositives: Finding[];
}

const rank = (s: string): number => (SEVERITIES as readonly string[]).indexOf(s);
const number = (id: string): number => Number(id.replace(/\D/g, ""));

/** Overlap of the two line ranges, and the gap between them when they do not touch. */
function distance(f: Finding, e: CaseEntry): { overlap: number; gap: number } | undefined {
  const { startLine: s, endLine: t } = f.location;
  if (s === undefined || t === undefined) return undefined;
  if (f.location.file !== e.file || f.location.side !== e.side) return undefined;
  if (t < e.startLine - SLACK || s > e.endLine + SLACK) return undefined;
  const overlap = Math.max(0, Math.min(t, e.endLine) - Math.max(s, e.startLine) + 1);
  return { overlap, gap: overlap > 0 ? 0 : Math.max(s - e.endLine, e.startLine - t) };
}

function matches(f: Finding, e: CaseEntry): { overlap: number; gap: number } | undefined {
  const d = distance(f, e);
  if (!d) return undefined;
  if (e.severity && Math.abs(rank(f.severity) - rank(e.severity)) > SEVERITY_STEPS)
    return undefined;
  return d;
}

/**
 * Pairs a review's findings with a case's entries, one to one. Entries go in case order, `expected`
 * before `acceptable`; each takes the free matching finding with the largest overlap, then the
 * smallest gap, then the lowest finding number, so the order of the findings does not matter.
 */
export function matchRun(c: EvalCase, review: Review): RunMatch {
  const free = new Set(review.findings);
  const taken: CaseEntry[] = [];
  const out: RunMatch = { matched: [], acceptable: [], duplicates: [], falsePositives: [] };
  const seeds = new Set(c.expected);
  for (const entry of [...c.expected, ...c.acceptable]) {
    let best: { finding: Finding; overlap: number; gap: number } | undefined;
    for (const finding of free) {
      const d = matches(finding, entry);
      if (!d) continue;
      const better =
        !best ||
        d.overlap > best.overlap ||
        (d.overlap === best.overlap &&
          (d.gap < best.gap ||
            (d.gap === best.gap && number(finding.id) < number(best.finding.id))));
      if (better) best = { finding, ...d };
    }
    if (!best) continue;
    free.delete(best.finding);
    taken.push(entry);
    (seeds.has(entry) ? out.matched : out.acceptable).push({ entry, finding: best.finding });
  }
  const byId = (a: Finding, b: Finding) => number(a.id) - number(b.id);
  for (const finding of [...free].sort(byId)) {
    (taken.some((e) => matches(finding, e)) ? out.duplicates : out.falsePositives).push(finding);
  }
  return out;
}
