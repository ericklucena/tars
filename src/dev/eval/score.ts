import { basename } from "node:path";
import { SEVERITIES, type Severity } from "../../core/guidelines/rules.ts";
import type { Finding, Level, Review } from "../../core/review/types.ts";
import {
  alignmentLevels,
  alignmentLines,
  type CaseAlignment,
  scoreCaseAlignment,
} from "./alignment.ts";
import type { EvalCase } from "./case.ts";
import { matchRun } from "./match.ts";

/** The N1 targets: recall of blocker and major seeds per level; every blocker stable. */
export const N1_TARGETS: Record<Level, { recall: number | null }> = {
  quick: { recall: null },
  standard: { recall: 0.7 },
  deep: { recall: 0.8 },
};
/** A blocker is stable when found in at least this share of the runs (4 of 5). */
export const STABLE_SHARE = 0.8;

export interface Run {
  file: string;
  review: Review;
}

export interface Ratio {
  n: number;
  d: number;
}

export interface SeedScore {
  id: string;
  severity: Severity;
  file: string;
  startLine: number;
  endLine: number;
  summary: string;
  found: number;
}

export interface FalsePositive {
  run: string;
  id: string;
  severity: Severity;
  file: string;
  startLine?: number;
  title: string;
}

export interface CaseScore {
  repo: string;
  name: string;
  level: Level;
  runs: number;
  seeds: SeedScore[];
  falsePositives: FalsePositive[];
  duplicates: number;
  severityExact: Ratio;
  ruleAgreement: Ratio;
  /** Ticket alignment over the runs, for a case with a ticket; absent otherwise. */
  alignment?: CaseAlignment;
}

export interface LevelScore {
  level: Level;
  cases: number;
  runs: number;
  /** Null when the level has no blocker or major seeds. */
  recall: Ratio | null;
  recallTarget: number | null;
  stableBlockers: Ratio;
  falsePositives: number;
  falsePositivesBySeverity: Record<Severity, number>;
  duplicates: number;
  severityExact: Ratio;
  ruleAgreement: Ratio;
  /** True when recall or stability is under its target. */
  below: { recall: boolean; stable: boolean };
}

/** Scores the runs of one case; all runs must be at one level (the caller checks). */
export function scoreCase(c: EvalCase, runs: Run[]): CaseScore {
  const first = runs[0];
  if (!first) throw new Error(`${c.repo}/${c.name}: no runs`);
  const seeds: SeedScore[] = c.expected.map((e) => ({
    id: e.id,
    severity: e.severity as Severity,
    file: e.file,
    startLine: e.startLine,
    endLine: e.endLine,
    summary: e.summary,
    found: 0,
  }));
  const score: CaseScore = {
    repo: c.repo,
    name: c.name,
    level: first.review.level,
    runs: runs.length,
    seeds,
    falsePositives: [],
    duplicates: 0,
    severityExact: { n: 0, d: 0 },
    ruleAgreement: { n: 0, d: 0 },
  };
  for (const run of runs) {
    const m = matchRun(c, run.review);
    for (const { entry, finding } of m.matched) {
      const seed = seeds.find((s) => s.id === entry.id) as SeedScore;
      seed.found++;
      score.severityExact.d++;
      score.ruleAgreement.d++;
      if (finding.severity === entry.severity) score.severityExact.n++;
      if (entry.rules.includes(finding.rule)) score.ruleAgreement.n++;
    }
    score.duplicates += m.duplicates.length;
    for (const f of m.falsePositives) score.falsePositives.push(falsePositive(run.file, f));
  }
  const alignment = scoreCaseAlignment(c, runs);
  if (alignment) score.alignment = alignment;
  return score;
}

function falsePositive(run: string, f: Finding): FalsePositive {
  const out: FalsePositive = {
    run,
    id: f.id,
    severity: f.severity,
    file: f.location.file,
    title: f.title,
  };
  if (f.location.startLine !== undefined) out.startLine = f.location.startLine;
  return out;
}

const add = (a: Ratio, b: Ratio): Ratio => ({ n: a.n + b.n, d: a.d + b.d });

/** Pools the case scores by level, in `quick`, `standard`, `deep` order; levels with no case are left out. */
export function scoreLevels(cases: CaseScore[]): LevelScore[] {
  const out: LevelScore[] = [];
  for (const level of ["quick", "standard", "deep"] as const) {
    const at = cases.filter((c) => c.level === level);
    if (at.length === 0) continue;
    let recall: Ratio = { n: 0, d: 0 };
    let stable: Ratio = { n: 0, d: 0 };
    const bySeverity = Object.fromEntries(SEVERITIES.map((s) => [s, 0])) as Record<
      Severity,
      number
    >;
    let severityExact: Ratio = { n: 0, d: 0 };
    let ruleAgreement: Ratio = { n: 0, d: 0 };
    let duplicates = 0;
    let falsePositives = 0;
    for (const c of at) {
      for (const s of c.seeds) {
        if (s.severity === "blocker" || s.severity === "major") {
          recall = add(recall, { n: s.found, d: c.runs });
        }
        if (s.severity === "blocker") {
          stable = add(stable, { n: s.found >= Math.ceil(STABLE_SHARE * c.runs) ? 1 : 0, d: 1 });
        }
      }
      for (const f of c.falsePositives) bySeverity[f.severity]++;
      falsePositives += c.falsePositives.length;
      duplicates += c.duplicates;
      severityExact = add(severityExact, c.severityExact);
      ruleAgreement = add(ruleAgreement, c.ruleAgreement);
    }
    const target = N1_TARGETS[level].recall;
    out.push({
      level,
      cases: at.length,
      runs: at.reduce((n, c) => n + c.runs, 0),
      recall: recall.d === 0 ? null : recall,
      recallTarget: target,
      stableBlockers: stable,
      falsePositives,
      falsePositivesBySeverity: bySeverity,
      duplicates,
      severityExact,
      ruleAgreement,
      below: {
        recall: target !== null && recall.d > 0 && recall.n / recall.d < target,
        stable: stable.n < stable.d,
      },
    });
  }
  return out;
}

const pct = (r: Ratio): string => (r.d === 0 ? "—" : `${Math.round((100 * r.n) / r.d)}%`);
const per = (n: number, runs: number): string => (n / runs).toFixed(1);
const lines = (s: number, e: number): string => (s === e ? `${s}` : `${s}-${e}`);

function levelLines(l: LevelScore): string[] {
  const rows: [string, string][] = [
    [
      "recall, blockers and majors",
      `${l.recall ? `${pct(l.recall)} (${l.recall.n}/${l.recall.d})` : "—"}   ${
        l.recallTarget === null
          ? `no target at ${l.level}`
          : `target: ${Math.round(100 * l.recallTarget)}%${l.below.recall ? "  BELOW" : ""}`
      }`,
    ],
    [
      "stable blockers",
      `${l.stableBlockers.n}/${l.stableBlockers.d}   target: all${l.below.stable ? "  BELOW" : ""}`,
    ],
    [
      "false positives per run",
      `${per(l.falsePositives, l.runs)} (${SEVERITIES.map(
        (s) => `${s} ${per(l.falsePositivesBySeverity[s], l.runs)}`,
      ).join(", ")})`,
    ],
    ["duplicates per run", per(l.duplicates, l.runs)],
    ["severity exact", pct(l.severityExact)],
    ["rule agreement", pct(l.ruleAgreement)],
  ];
  const width = Math.max(...rows.map(([k]) => k.length));
  return rows.map(([k, v]) => `  ${k.padEnd(width)}   ${v}`);
}

function caseLines(c: CaseScore): string[] {
  const where = (s: SeedScore) => `${basename(s.file)}:${lines(s.startLine, s.endLine)}`;
  const w = Math.max(0, ...c.seeds.map((s) => where(s).length));
  const out = [`${c.repo}/${c.name} (${c.runs} run${c.runs === 1 ? "" : "s"}, ${c.level})`];
  for (const s of c.seeds) {
    out.push(
      `  ${s.id}  ${s.severity.padEnd(7)}  ${s.found}/${c.runs}  ${where(s).padEnd(w)}  ${s.summary}`,
    );
  }
  if (c.seeds.length === 0) out.push("  no seeds");
  if (c.falsePositives.length > 0) {
    out.push("  false positives:");
    for (const f of c.falsePositives) {
      const at =
        f.startLine === undefined ? basename(f.file) : `${basename(f.file)}:${f.startLine}`;
      out.push(`    ${f.run}  ${f.id}  ${f.severity}  ${at}  ${f.title}`);
    }
  }
  return out;
}

/** The text report: a heading, one block per level, one per case. */
export function formatReport(label: string, levels: LevelScore[], cases: CaseScore[]): string {
  const runs = cases.reduce((n, c) => n + c.runs, 0);
  const out = [`eval-score: ${label} (${cases.length} cases, ${runs} runs)`];
  for (const l of levels)
    out.push("", `${l.level} (${l.cases} cases, ${l.runs} runs)`, ...levelLines(l));
  out.push(...alignmentLines(alignmentLevels(cases)));
  for (const c of cases) out.push("", ...caseLines(c));
  return `${out.join("\n")}\n`;
}
