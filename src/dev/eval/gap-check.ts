// The checks on a saved test-gap report and the report over a results folder
// (testing.md § Test-gap evaluation).
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { formatProblems } from "../../core/review/errors.ts";
import { renderTestGapsChat } from "../../core/test-gaps/render/chat.ts";
import type { Gap, TestGaps } from "../../core/test-gaps/types.ts";
import { validateTestGaps } from "../../core/test-gaps/validate.ts";
import { ANSWER_SUFFIX, answerProblem, linesAfterBlock } from "./answer.ts";
import { listCases } from "./case.ts";
import { countLines, failureLines, type Totals, totalsOf } from "./check-report.ts";
import { type GapCase, type GapSeed, loadGapCase, type NotGap } from "./gap-case.ts";
import { UsageError } from "./results.ts";

export const GAP_CHECKS = [
  "valid",
  "found",
  "risk",
  "tests",
  "notGaps",
  "limits",
  "answer",
] as const;
export type GapCheckId = (typeof GAP_CHECKS)[number];

export interface GapFailure {
  check: GapCheckId;
  problem: string;
}

export const MAX_GAPS = 15;
export const MAX_UNCHANGED = 5;
export const MAX_TESTS = 3;
const WIDEN = 3;
const SAVED = "<saved>";

const overlap = (a: [number, number], b: [number, number]): boolean => a[0] <= b[1] && b[0] <= a[1];

/** A gap matches a seed: same file, lines overlapping the seed's widened by 3. No lines: no match. */
export function matches(gap: Gap, seed: GapSeed): boolean {
  const { file, startLine, endLine } = gap.location;
  if (file !== seed.file || startLine === undefined || endLine === undefined) return false;
  return overlap([startLine, endLine], [seed.startLine - WIDEN, seed.endLine + WIDEN]);
}

/** A gap hits a not-gap: same file, and lines overlapping when the entry has lines. */
export function hits(gap: Gap, notGap: NotGap): boolean {
  const { file, startLine, endLine } = gap.location;
  if (file !== notGap.file) return false;
  if (notGap.startLine === undefined || notGap.endLine === undefined) return true;
  if (startLine === undefined || endLine === undefined) return false;
  return overlap([startLine, endLine], [notGap.startLine, notGap.endLine]);
}

export const gapChecksOf = (hasAnswer: boolean): GapCheckId[] =>
  GAP_CHECKS.filter((id) => id !== "answer" || hasAnswer);

export interface GapRunCheck {
  failed: GapFailure[];
  /** Non-blank lines after the chat block; `null` with no answer or no block found. */
  after: number | null;
  /** Gaps that match no seed and hit no not-gap. */
  other: number;
  /** The seeds matched by at least one gap. */
  found: string[];
}

function afterOf(report: TestGaps, answer: string): { after: number; longest: number } | null {
  return linesAfterBlock(answer, renderTestGapsChat(report, SAVED), SAVED);
}

/**
 * Checks one saved run: its JSON (`undefined` when it did not parse), the Markdown beside it
 * (`null` when missing) and the answer file (`null` when there is none). A run that is not a valid
 * report fails every check.
 */
export function checkGapRun(
  c: GapCase,
  json: unknown,
  md: string | null,
  answer: string | null,
): GapRunCheck {
  const checks = gapChecksOf(answer !== null);
  const problems = json === undefined ? [] : validateTestGaps(json);
  if (json === undefined || problems.length > 0 || md === null) {
    const why =
      json === undefined
        ? "the file is not valid JSON"
        : problems.length > 0
          ? (formatProblems(problems, "test-gaps").split("\n")[0] ?? "").replace(/^draft: /, "")
          : "the Markdown file is missing";
    return {
      failed: checks.map((check) => ({
        check,
        problem: check === "valid" ? why : "not a valid report",
      })),
      after: null,
      other: 0,
      found: [],
    };
  }
  const report = json as TestGaps;
  const failed: GapFailure[] = [];
  const fail = (check: GapCheckId, problem: string) => failed.push({ check, problem });
  const { gaps } = report;
  const short = (path: string) => path.split("/").pop() ?? path;

  const found: string[] = [];
  for (const seed of c.expected) {
    const m = gaps.filter((g) => matches(g, seed));
    if (m.length === 0) {
      fail("found", `${seed.id} not found`);
      continue;
    }
    found.push(seed.id);
    if (!m.some((g) => seed.risks.includes(g.risk))) {
      fail(
        "risk",
        `${seed.id}: risk ${m.map((g) => g.risk).join("/")}; expected ${seed.risks.join(" or ")}`,
      );
    }
    if (!m.some((g) => g.tests.some((t) => seed.testFiles.includes(t.file)))) {
      fail("tests", `${seed.id}: no suggested test in ${seed.testFiles.join(" or ")}`);
    }
  }

  for (const g of gaps) {
    for (const n of c.notGaps) {
      if (hits(g, n)) {
        const { startLine, endLine } = g.location;
        const at = startLine === undefined ? "" : `:${startLine}-${endLine}`;
        fail("notGaps", `${g.id} names ${n.id} (${short(g.location.file)}${at})`);
      }
    }
  }
  const other = gaps.filter(
    (g) => !c.expected.some((s) => matches(g, s)) && !c.notGaps.some((n) => hits(g, n)),
  ).length;

  if (gaps.length > MAX_GAPS) fail("limits", `${gaps.length} gaps; at most ${MAX_GAPS}`);
  const unchanged = gaps.filter((g) => !g.changed).length;
  if (unchanged > MAX_UNCHANGED) {
    fail("limits", `${unchanged} gaps in unchanged files; at most ${MAX_UNCHANGED}`);
  }
  for (const g of gaps) {
    if (g.tests.length > MAX_TESTS)
      fail("limits", `${g.id}: ${g.tests.length} tests; at most ${MAX_TESTS}`);
    g.tests.forEach((t, i) => {
      if (t.code === undefined) return;
      if (g.risk !== "high") fail("limits", `${g.id}: code on a ${g.risk} gap`);
      else if (i > 0) fail("limits", `${g.id}: code on test ${i + 1}`);
    });
  }

  let after: number | null = null;
  if (answer !== null) {
    const block = afterOf(report, answer);
    after = block?.after ?? null;
    const high = report.summary.counts.high > 0 ? "there is a high gap" : null;
    const problem = answerProblem(block, high);
    if (problem !== null) fail("answer", problem);
  }
  return { failed, after, other, found };
}

export interface GapRunResult {
  file: string;
  failed: GapFailure[];
  checks: GapCheckId[];
  after: number | null;
  other: number;
}
export interface GapCaseResult {
  repo: string;
  case: string;
  seeds: { id: string; summary: string; where: string; found: number }[];
  runs: GapRunResult[];
}

/** Checks every `<results>/<repo>/<case>/run-<k>.json` against `casesDir`. */
export async function checkGapResults(results: string, casesDir: string): Promise<GapCaseResult[]> {
  if (!existsSync(results)) throw new UsageError(`${results}: no such folder`);
  const out: GapCaseResult[] = [];
  for (const { repo, name } of await listCases(results)) {
    const names = (await readdir(join(results, repo, name)))
      .filter((n) => n.endsWith(".json"))
      .sort();
    if (names.length === 0) continue;
    if (!existsSync(join(casesDir, repo, name, "case.json"))) {
      throw new UsageError(`${repo}/${name}: no case.json in ${join(casesDir, repo, name)}`);
    }
    const c = await loadGapCase(casesDir, repo, name);
    const runs: GapRunResult[] = [];
    const seeds = c.expected.map((s) => ({
      id: s.id,
      summary: s.summary,
      where: `${s.file.split("/").pop()}:${s.startLine}-${s.endLine}`,
      found: 0,
    }));
    for (const file of names) {
      const base = join(results, repo, name, file.slice(0, -".json".length));
      let json: unknown;
      try {
        json = JSON.parse(await readFile(`${base}.json`, "utf8"));
      } catch {
        json = undefined;
      }
      const md = existsSync(`${base}.md`) ? await readFile(`${base}.md`, "utf8") : null;
      const answerFile = `${base}${ANSWER_SUFFIX}`;
      const answer = existsSync(answerFile) ? await readFile(answerFile, "utf8") : null;
      const r = checkGapRun(c, json, md, answer);
      for (const s of seeds) if (r.found.includes(s.id)) s.found++;
      runs.push({
        file,
        failed: r.failed,
        checks: gapChecksOf(answer !== null),
        after: r.after,
        other: r.other,
      });
    }
    out.push({ repo, case: name, seeds, runs });
  }
  if (out.length === 0) throw new UsageError(`${results}: no test-gap report found`);
  return out;
}

export const gapTotals = (cases: GapCaseResult[]): Totals => totalsOf(cases);

/** The report of testing.md: a count per check, then per case the seeds found and the failures. */
export function formatGapReport(results: string, cases: GapCaseResult[]): string {
  const runs = cases.reduce((n, c) => n + c.runs.length, 0);
  const valid = cases
    .flatMap((c) => c.runs)
    .filter((r) => !r.failed.some((f) => f.check === "valid"));
  const other = valid.length === 0 ? 0 : valid.reduce((n, r) => n + r.other, 0) / valid.length;
  const lines = [
    `eval-gap-check: ${results} (${cases.length} cases, ${runs} runs)`,
    "",
    ...countLines(GAP_CHECKS, cases),
    `  other gaps per run     ${other.toFixed(1)}`,
  ];
  for (const c of cases) {
    const failures = failureLines([c]).slice(2);
    if (c.seeds.length === 0 && failures.length === 0) continue;
    lines.push("", `${c.repo}/${c.case} (${c.runs.length} runs)`);
    for (const s of c.seeds) {
      lines.push(`  ${s.id}  ${s.found}/${c.runs.length}  ${s.where}  ${s.summary}`);
    }
    lines.push(...failures);
  }
  return `${lines.join("\n")}\n`;
}
