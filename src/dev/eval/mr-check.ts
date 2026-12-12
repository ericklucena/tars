// The checks on a saved MR description and the report over a results folder
// (testing.md § MR description evaluation).
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "yaml";
import { isPlaceholder, texts } from "../../core/mr/check.ts";
import type { MrDraft } from "../../core/mr/draft.ts";
import { renderMrChat } from "../../core/mr/render/chat.ts";
import { buildTitle } from "../../core/mr/title.ts";
import { type MrDescription, RISK_LEVELS } from "../../core/mr/types.ts";
import { validateMr } from "../../core/mr/validate.ts";
import { formatProblems } from "../../core/review/errors.ts";
import { ANSWER_SUFFIX, linesAfterBlock } from "./answer.ts";
import { listCases } from "./case.ts";
import { loadMrCase, type MrCase } from "./mr-case.ts";
import { UsageError } from "./results.ts";

export const CHECKS = [
  "valid",
  "sections",
  "placeholder",
  "title",
  "ticket",
  "evidence",
  "deployment",
  "screenshots",
  "risk",
  "review",
  "answer",
] as const;
export type CheckId = (typeof CHECKS)[number];

export interface Failure {
  check: CheckId;
  problem: string;
}

export const NO_EVIDENCE = "No evidence of testing in the changed files or the commit messages.";
const DEFAULT_TITLE_FORMAT = "{key} {type}: {summary}";
const REQUIRED = [
  "Summary",
  "Ticket",
  "Changes",
  "Reviewer guide",
  "How it was tested",
  "Risk and rollback",
];

/** The case's `mr.titleFormat`, or the default. */
export function titleFormatOf(c: MrCase): string {
  const doc: unknown = c.config === null ? null : parse(c.config);
  const format = (doc as { mr?: { titleFormat?: unknown } } | null)?.mr?.titleFormat;
  return typeof format === "string" ? format : DEFAULT_TITLE_FORMAT;
}

/** The checks that apply to a case: `review` only with a saved review; `answer` is per run. */
export const checksOf = (c: MrCase): CheckId[] =>
  CHECKS.filter((id) => id !== "answer" && (id !== "review" || c.review !== null));

/** The checks that apply to one run: the case's, and `answer` when the run has an answer file. */
export const runChecksOf = (c: MrCase, hasAnswer: boolean): CheckId[] =>
  hasAnswer ? [...checksOf(c), "answer"] : checksOf(c);

export const MAX_AFTER_LINE = 200;
const SAVED = "<saved>";

/**
 * What follows the chat block in the answer: `null` when the description is not valid or no line
 * of the answer is the block's last line.
 */
export function afterOf(json: unknown, answer: string): { after: number; longest: number } | null {
  if (json === undefined || validateMr(json).length > 0) return null;
  return linesAfterBlock(answer, renderMrChat(json as MrDescription, SAVED), SAVED);
}

/**
 * Checks one saved run: its JSON (`undefined` when it did not parse) and the Markdown beside it
 * (`null` when missing). A run that is not a valid description fails every check.
 */
export function checkRun(
  c: MrCase,
  json: unknown,
  md: string | null,
  answer: string | null = null,
): Failure[] {
  const problems = json === undefined ? [] : validateMr(json);
  if (json === undefined || problems.length > 0 || md === null) {
    const why =
      json === undefined
        ? "the file is not valid JSON"
        : problems.length > 0
          ? (formatProblems(problems, "mr").split("\n")[0] ?? "").replace(/^draft: /, "")
          : "the Markdown file is missing";
    return runChecksOf(c, answer !== null).map((check) => ({
      check,
      problem: check === "valid" ? why : "not a valid description",
    }));
  }
  const mr = json as MrDescription;
  const out: Failure[] = [];
  const fail = (check: CheckId, problem: string) => out.push({ check, problem });
  const lines = md.split("\n");
  const { expect } = c;

  // sections
  const headings = lines.filter((l) => l.startsWith("## ")).map((l) => l.slice(3).trim());
  const wanted = [
    ...REQUIRED,
    ...(mr.deployment === undefined ? [] : ["Migrations and deployment"]),
    ...(mr.screenshots === undefined ? [] : ["Screenshots"]),
  ];
  if (headings.join("|") !== wanted.join("|")) {
    fail("sections", `headings are ${headings.join(", ")}; expected ${wanted.join(", ")}`);
  }

  // placeholder
  for (const [path, text] of texts(mr as unknown as MrDraft)) {
    if (isPlaceholder(text)) fail("placeholder", `${path}: "${text}"`);
  }
  const na = lines.findIndex((l) => /\bN\/A\b/i.test(l));
  if (na >= 0) fail("placeholder", `the Markdown says N/A on line ${na + 1}`);

  // title
  if (!expect.types.includes(mr.title.type)) {
    fail("title", `type ${mr.title.type}; expected ${expect.types.join(" or ")}`);
  }
  const title = buildTitle(titleFormatOf(c), {
    key: expect.ticket?.key ?? null,
    type: mr.title.type,
    summary: mr.title.summary,
  });
  if (mr.title.text !== title) fail("title", `text is "${mr.title.text}"; expected "${title}"`);

  // ticket
  const t = mr.ticket;
  const e = expect.ticket;
  if (e === null || t === null) {
    if (e !== t) fail("ticket", e === null ? `found ${t?.key}; expected none` : "no ticket found");
  } else if (t.key !== e.key || t.from !== e.from || t.others.join(",") !== e.others.join(",")) {
    fail(
      "ticket",
      `${t.key} from ${t.from}, others [${t.others}]; expected ${e.key} from ${e.from}, others [${e.others}]`,
    );
  }

  // evidence
  const evidence = mr.testing.evidence;
  const cited = new Set<string>();
  const testSubjects = expect.testCommits.map((n) => c.commits[n - 1]?.message);
  for (const item of evidence) {
    if (item.kind === "test-file") {
      cited.add(item.file);
      if (!expect.tests.includes(item.file)) fail("evidence", `not a changed test: ${item.file}`);
    } else if (!testSubjects.includes(item.subject)) {
      fail("evidence", `not a test commit: ${item.subject}`);
    }
  }
  for (const file of expect.tests) {
    if (!cited.has(file)) fail("evidence", `not cited: ${file}`);
  }
  if (expect.tests.length === 0 && expect.testCommits.length === 0) {
    if (evidence.length > 0) fail("evidence", "evidence given; none expected");
    if (!md.includes(NO_EVIDENCE)) fail("evidence", "the Markdown lacks the no-evidence sentence");
  }

  // deployment, screenshots, risk
  for (const key of ["deployment", "screenshots"] as const) {
    const present = mr[key] !== undefined;
    if (expect[key] === true && !present) fail(key, "missing");
    if (expect[key] === false && present) fail(key, "present; the change needs none");
  }
  if (expect.risk !== undefined) {
    if (RISK_LEVELS.indexOf(mr.risk.level) < RISK_LEVELS.indexOf(expect.risk)) {
      fail("risk", `${mr.risk.level}; expected at least ${expect.risk}`);
    }
  }

  // review (M3)
  if (c.review !== null) {
    const at = (c.review as { createdAt?: unknown }).createdAt;
    if (mr.review === null) fail("review", "the saved review was not used");
    else if (mr.review.createdAt !== at)
      fail("review", `used ${mr.review.file}, not the case's review`);
    if (mr.reviewerGuide.focus.length === 0) fail("review", "no focus point");
    const leak = [/\bTARS\b/, /\bF[0-9]+\b/, /\b[a-z0-9-]+\/[a-z0-9-]+#[a-z0-9-]+\b/].find((re) =>
      re.test(md),
    );
    if (leak !== undefined) fail("review", `the Markdown names the review (${leak.source})`);
  }

  // answer
  if (answer !== null) {
    const found = afterOf(mr, answer);
    if (found === null) fail("answer", "no chat block in the answer");
    else if (found.after > 1) fail("answer", `${found.after} lines after the block; at most 1`);
    else if (found.longest > MAX_AFTER_LINE) {
      fail(
        "answer",
        `the line after the block is ${found.longest} characters; at most ${MAX_AFTER_LINE}`,
      );
    } else if (found.after > 0 && (mr.review?.open.blocker ?? 0) > 0) {
      fail("answer", "a line after the block; none when a blocker is open");
    }
  }
  return out;
}

export interface RunResult {
  file: string;
  failed: Failure[];
  /** The checks that applied to this run: the case's, and `answer` with an answer file. */
  checks: CheckId[];
  /** Non-blank lines after the chat block; `null` with no answer file or no block found. */
  after: number | null;
}
export interface MrCaseResult {
  repo: string;
  case: string;
  checks: CheckId[];
  runs: RunResult[];
}

/** Checks every `<results>/<repo>/<case>/run-<k>.json` against `casesDir`. */
export async function checkMrResults(results: string, casesDir: string): Promise<MrCaseResult[]> {
  if (!existsSync(results)) throw new UsageError(`${results}: no such folder`);
  const out: MrCaseResult[] = [];
  for (const { repo, name } of await listCases(results)) {
    const names = (await readdir(join(results, repo, name)))
      .filter((n) => n.endsWith(".json"))
      .sort();
    if (names.length === 0) continue;
    if (!existsSync(join(casesDir, repo, name, "case.json"))) {
      throw new UsageError(`${repo}/${name}: no case.json in ${join(casesDir, repo, name)}`);
    }
    const c = await loadMrCase(casesDir, repo, name);
    const runs: RunResult[] = [];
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
      runs.push({
        file,
        failed: checkRun(c, json, md, answer),
        checks: runChecksOf(c, answer !== null),
        after: answer === null ? null : (afterOf(json, answer)?.after ?? null),
      });
    }
    out.push({ repo, case: name, checks: checksOf(c), runs });
  }
  if (out.length === 0) throw new UsageError(`${results}: no description found`);
  return out;
}

export interface MrTotals {
  checks: Record<string, { passed: number; runs: number }>;
  all: { passed: number; runs: number };
}

export function totals(cases: MrCaseResult[]): MrTotals {
  const checks: MrTotals["checks"] = {};
  const all = { passed: 0, runs: 0 };
  for (const c of cases) {
    for (const r of c.runs) {
      all.runs++;
      if (r.failed.length === 0) all.passed++;
      for (const id of r.checks) {
        const t = checks[id] ?? { passed: 0, runs: 0 };
        checks[id] = t;
        t.runs++;
        if (!r.failed.some((f) => f.check === id)) t.passed++;
      }
    }
  }
  return { checks, all };
}

/** The report of testing.md: a count per check, then the failures per case. */
export function formatMrReport(results: string, cases: MrCaseResult[]): string {
  const t = totals(cases);
  const runs = t.all.runs;
  const lines = [`eval-mr-check: ${results} (${cases.length} cases, ${runs} runs)`, ""];
  const width = Math.max(...CHECKS.map((c) => c.length), "all checks".length);
  const count = (x: { passed: number; runs: number }) => `${x.passed}/${x.runs}`;
  const rows: [string, string][] = CHECKS.flatMap((id) => {
    const x = t.checks[id];
    return x === undefined ? [] : [[id, count(x)] as [string, string]];
  });
  rows.push(["all checks", count(t.all)]);
  const numWidth = Math.max(...rows.map(([, n]) => n.length));
  for (const [name, n] of rows) lines.push(`  ${name.padEnd(width)}   ${n.padStart(numWidth)}`);
  const afters = cases.flatMap((c) => c.runs).flatMap((r) => (r.after === null ? [] : [r.after]));
  if (afters.length > 0) {
    const text = afters.filter((n) => n > 0).length;
    const long = afters.filter((n) => n > 1).length;
    lines.push(
      `  text after the block   ${text}/${afters.length} runs (more than one line: ${long})`,
    );
  }
  for (const c of cases) {
    const bad = c.runs.filter((r) => r.failed.length > 0);
    if (bad.length === 0) continue;
    lines.push("", `${c.repo}/${c.case} (${c.runs.length} runs)`);
    for (const r of bad) {
      for (const f of r.failed) lines.push(`  ${r.file}  ${f.check.padEnd(12)} ${f.problem}`);
    }
  }
  return `${lines.join("\n")}\n`;
}
