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
import { ANSWER_SUFFIX, answerProblem, linesAfterBlock } from "./answer.ts";
import { listCases } from "./case.ts";
import { countLines, failureLines, type Totals, totalsOf } from "./check-report.ts";
import { loadMrCase, MR_DIAGRAM_KEYS, type MrCase } from "./mr-case.ts";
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
  "form",
  "diagrams",
  "review",
  "ticketTitle",
  "answer",
  "reason",
] as const;
export type CheckId = (typeof CHECKS)[number];

export interface Failure {
  check: CheckId;
  problem: string;
}

export const NO_EVIDENCE = "No evidence of testing in the changed files or the commit messages.";
const DEFAULT_TITLE_FORMAT = "{key} {type}: {summary}";
const SHORT = ["Summary", "How it was tested", "Risk and rollback"];

/** The case's `mr.titleFormat`, or the default. */
export function titleFormatOf(c: MrCase): string {
  const doc: unknown = c.config === null ? null : parse(c.config);
  const format = (doc as { mr?: { titleFormat?: unknown } } | null)?.mr?.titleFormat;
  return typeof format === "string" ? format : DEFAULT_TITLE_FORMAT;
}

/**
 * The checks that apply to a case: `review` only with a saved review, `form` and `diagrams` only
 * when the case expects them; `answer` is per run.
 */
export const checksOf = (c: MrCase): CheckId[] =>
  CHECKS.filter(
    (id) =>
      id !== "answer" &&
      id !== "reason" &&
      (id !== "ticketTitle" || (c.ticket ?? null) !== null) &&
      (id !== "review" || c.review !== null) &&
      (id !== "form" || c.expect.form !== undefined) &&
      (id !== "diagrams" || c.expect.diagrams !== undefined),
  );

/**
 * The checks that apply to one run: the case's, and with an answer file `answer` and, for a case
 * with a ticket, `reason`.
 */
export const runChecksOf = (c: MrCase, hasAnswer: boolean): CheckId[] =>
  hasAnswer
    ? [...checksOf(c), "answer", ...(c.expect.reason === undefined ? [] : (["reason"] as const))]
    : checksOf(c);

const SAVED = "<saved>";

/** The start of the skill's fixed line when no reason was given; it is not counted after the block. */
export const REASON_LINE_START = "The reason for this change is not in the commits";

/** True when the answer has the skill's reason line (counted, never judged). */
export const hasReasonLine = (answer: string): boolean =>
  answer.split("\n").some((l) => l.trim().startsWith(REASON_LINE_START));

/**
 * What follows the chat block in the answer: `null` when the description is not valid or no line
 * of the answer is the block's last line.
 */
export function afterOf(json: unknown, answer: string): { after: number; longest: number } | null {
  if (json === undefined || validateMr(json).length > 0) return null;
  const kept = answer
    .split("\n")
    .filter((l) => !l.trim().startsWith(REASON_LINE_START))
    .join("\n");
  return linesAfterBlock(kept, renderMrChat(json as MrDescription, SAVED), SAVED);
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
  const wanted =
    mr.form === "short"
      ? SHORT
      : [
          "Summary",
          "Approach",
          "Reviewer guide",
          ...(mr.knownIssues === undefined ? [] : ["Known issues"]),
          "How it was tested",
          "Risk and rollback",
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

  // form, diagrams
  if (expect.form !== undefined && mr.form !== expect.form) {
    fail("form", `${mr.form}; expected ${expect.form}`);
  }
  for (const key of MR_DIAGRAM_KEYS) {
    const want = expect.diagrams?.[key];
    const present = mr.diagrams?.[key] !== undefined;
    if (want === true && !present) fail("diagrams", `${key} missing`);
    if (want === false && present) fail("diagrams", `${key} present; the change needs none`);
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

  // ticketTitle (5.8): the skill passed the ticket record to the script
  if (c.ticket) {
    if (mr.ticket?.summary !== c.ticket.summary) {
      fail(
        "ticketTitle",
        `the saved ticket title is ${JSON.stringify(mr.ticket?.summary ?? null)}; expected ${JSON.stringify(c.ticket.summary)}`,
      );
    }
  }

  // answer
  if (answer !== null) {
    const blocker = (mr.review?.open.blocker ?? 0) > 0 ? "a blocker is open" : null;
    const problem = answerProblem(afterOf(mr, answer), blocker);
    if (problem !== null) fail("answer", problem);
    if (expect.reason !== undefined && hasReasonLine(answer) !== (expect.reason === "task-only")) {
      fail(
        "reason",
        expect.reason === "task-only"
          ? "no reason line; the ticket only names a task"
          : "the reason line is there; the ticket says why",
      );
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
  /** Whether the answer has the skill's reason line; `null` with no answer file. */
  reason: boolean | null;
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
        reason: answer === null ? null : hasReasonLine(answer),
      });
    }
    out.push({ repo, case: name, checks: checksOf(c), runs });
  }
  if (out.length === 0) throw new UsageError(`${results}: no description found`);
  return out;
}

export type MrTotals = Totals;
export const totals = (cases: MrCaseResult[]): MrTotals => totalsOf(cases);

/** `reason line <k>/<m> runs` over the runs with an answer file; nothing without one. */
function reasonLines(cases: MrCaseResult[]): string[] {
  const known = cases.flatMap((c) => c.runs).flatMap((r) => (r.reason === null ? [] : [r.reason]));
  if (known.length === 0) return [];
  return [`  reason line   ${known.filter(Boolean).length}/${known.length} runs`];
}

/** The report of testing.md: a count per check, then the failures per case. */
export function formatMrReport(results: string, cases: MrCaseResult[]): string {
  const runs = totals(cases).all.runs;
  const lines = [
    `eval-mr-check: ${results} (${cases.length} cases, ${runs} runs)`,
    "",
    ...countLines(CHECKS, cases),
    ...reasonLines(cases),
    ...failureLines(cases),
  ];
  return `${lines.join("\n")}\n`;
}
