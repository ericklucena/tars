import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  MR_FORMS,
  MR_TYPES,
  type MrForm,
  type MrType,
  RISK_LEVELS,
  type RiskLevel,
} from "../../core/mr/types.ts";
import { formatProblems } from "../../core/review/errors.ts";
import { validateReview } from "../../core/review/validate.ts";
import { readTicketRecord } from "../../core/tickets/file.ts";
import type { TicketRecord } from "../../core/tickets/types.ts";
import { CaseError } from "./case.ts";

/** The places a description may have a diagram, in the order the checker reports them. */
export const MR_DIAGRAM_KEYS = ["approach", "before", "deployment"] as const;
export type MrDiagramKey = (typeof MR_DIAGRAM_KEYS)[number];

/** What a good description of the case's branch looks like (testing.md § MR description evaluation). */
export interface MrExpect {
  ticket: { key: string; from: "branch" | "commit"; others: string[] } | null;
  types: MrType[];
  /** Changed test files, project paths. */
  tests: string[];
  /** 1-based numbers of the commits whose subject names tests or a test run. */
  testCommits: number[];
  deployment?: boolean;
  screenshots?: boolean;
  risk?: RiskLevel;
  /** The form the script must choose; absent: either. */
  form?: MrForm;
  /** Per place: `true` present, `false` absent; a place left out is not judged. */
  diagrams?: Partial<Record<MrDiagramKey, boolean>>;
  /** With a ticket record: `ticket` says why the change exists, `task-only` only names a task. */
  reason?: "ticket" | "task-only";
}

export interface MrCase {
  repo: string;
  name: string;
  description: string;
  branch: string;
  commits: { message: string; deleted: string[] }[];
  /** The text of `config.yml`, which replaces the base's `.tars/config.yml`. */
  config: string | null;
  /** A saved review (valid), placed as the latest review of the branch. */
  review: unknown | null;
  /** The case's ticket record (`ticket.json`), placed as the skill would have saved it. */
  ticket?: TicketRecord | null;
  expect: MrExpect;
}

export const MAX_COMMITS = 5;

const TOP_KEYS = ["description", "branch", "commits", "expect"];
const EXPECT_KEYS = [
  "ticket",
  "types",
  "tests",
  "testCommits",
  "deployment",
  "screenshots",
  "risk",
  "form",
  "diagrams",
  "reason",
];

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const isPath = (v: unknown): v is string =>
  isText(v) && !v.startsWith("/") && !v.split("/").includes("..");
const isTextList = (v: unknown, test: (x: unknown) => boolean): v is string[] =>
  Array.isArray(v) && v.every(test);

async function readJson(path: string, name: string): Promise<unknown> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (e) {
    throw new CaseError(
      (e as NodeJS.ErrnoException).code === "ENOENT" ? `no ${name}` : `cannot read ${name}`,
    );
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new CaseError(`${name}: not valid JSON`);
  }
}

function expectOf(raw: unknown, commits: number): MrExpect {
  if (!isObject(raw)) throw new CaseError("expect: must be an object");
  for (const key of Object.keys(raw)) {
    if (!EXPECT_KEYS.includes(key)) throw new CaseError(`expect: unknown key ${key}`);
  }
  const {
    ticket,
    types,
    tests,
    testCommits,
    deployment,
    screenshots,
    risk,
    form,
    diagrams,
    reason,
  } = raw;
  let expectTicket: MrExpect["ticket"] = null;
  if (ticket !== null) {
    if (
      !isObject(ticket) ||
      Object.keys(ticket).some((k) => !["key", "from", "others"].includes(k)) ||
      !isText(ticket.key) ||
      (ticket.from !== "branch" && ticket.from !== "commit") ||
      !isTextList(ticket.others, isText)
    ) {
      throw new CaseError("expect.ticket: must be null or { key, from: branch|commit, others }");
    }
    expectTicket = { key: ticket.key, from: ticket.from, others: ticket.others };
  }
  if (
    !Array.isArray(types) ||
    types.length === 0 ||
    !types.every((t) => MR_TYPES.includes(t as MrType))
  ) {
    throw new CaseError(`expect.types: must list one or more of ${MR_TYPES.join(", ")}`);
  }
  if (!isTextList(tests, isPath)) throw new CaseError("expect.tests: must be a list of paths");
  const numbers = testCommits ?? [];
  if (
    !Array.isArray(numbers) ||
    !numbers.every((n) => Number.isInteger(n) && n >= 1 && n <= commits)
  ) {
    throw new CaseError(`expect.testCommits: must be commit numbers from 1 to ${commits}`);
  }
  for (const [key, value] of [
    ["deployment", deployment],
    ["screenshots", screenshots],
  ] as const) {
    if (value !== undefined && typeof value !== "boolean") {
      throw new CaseError(`expect.${key}: must be true or false`);
    }
  }
  if (risk !== undefined && !RISK_LEVELS.includes(risk as RiskLevel)) {
    throw new CaseError(`expect.risk: must be one of ${RISK_LEVELS.join(", ")}`);
  }
  if (form !== undefined && !MR_FORMS.includes(form as MrForm)) {
    throw new CaseError("expect.form: must be short or full");
  }
  if (
    diagrams !== undefined &&
    (!isObject(diagrams) ||
      Object.keys(diagrams).length === 0 ||
      Object.entries(diagrams).some(
        ([k, v]) => !(MR_DIAGRAM_KEYS as readonly string[]).includes(k) || typeof v !== "boolean",
      ))
  ) {
    throw new CaseError(
      "expect.diagrams: must be an object of approach, before and deployment, each true or false",
    );
  }
  const places = diagrams as MrExpect["diagrams"];
  if (places?.before === true && places.approach === false) {
    throw new CaseError("expect.diagrams.before: true needs approach not false");
  }
  if (places?.deployment === true && deployment !== true) {
    throw new CaseError("expect.diagrams.deployment: true needs expect.deployment true");
  }
  if (reason !== undefined && reason !== "ticket" && reason !== "task-only") {
    throw new CaseError("expect.reason: must be ticket or task-only");
  }
  const out: MrExpect = {
    ticket: expectTicket,
    types: types as MrType[],
    tests,
    testCommits: numbers as number[],
  };
  if (deployment !== undefined) out.deployment = deployment as boolean;
  if (screenshots !== undefined) out.screenshots = screenshots as boolean;
  if (risk !== undefined) out.risk = risk as RiskLevel;
  if (form !== undefined) out.form = form as MrForm;
  if (places !== undefined) out.diagrams = places;
  if (reason !== undefined) out.reason = reason;
  return out;
}

/** Reads and checks `<casesDir>/<repo>/<name>/`. Errors name `<repo>/<name>/case.json`. */
export async function loadMrCase(casesDir: string, repo: string, name: string): Promise<MrCase> {
  const dir = join(casesDir, repo, name);
  const label = `${repo}/${name}/case.json`;
  try {
    const raw = await readJson(join(dir, "case.json"), "case.json");
    if (!isObject(raw)) throw new CaseError("must be an object");
    for (const key of Object.keys(raw)) {
      if (!TOP_KEYS.includes(key)) throw new CaseError(`unknown key ${key}`);
    }
    if (!isText(raw.description) || raw.description.includes("\n")) {
      throw new CaseError("description: must be one line of text");
    }
    if (!isText(raw.branch) || /\s/.test(raw.branch)) {
      throw new CaseError("branch: must be a branch name");
    }
    if (!Array.isArray(raw.commits) || raw.commits.length < 1 || raw.commits.length > MAX_COMMITS) {
      throw new CaseError(`commits: must list 1 to ${MAX_COMMITS} commits`);
    }
    const commits = raw.commits.map((c: unknown, i: number) => {
      const at = `commits[${i}]`;
      if (!isObject(c)) throw new CaseError(`${at}: must be an object`);
      for (const key of Object.keys(c)) {
        if (!["message", "deleted"].includes(key)) throw new CaseError(`${at}: unknown key ${key}`);
      }
      if (!isText(c.message) || c.message.includes("\n")) {
        throw new CaseError(`${at}.message: must be one line of text`);
      }
      const deleted = c.deleted ?? [];
      if (!isTextList(deleted, isPath))
        throw new CaseError(`${at}.deleted: must be a list of paths`);
      if (deleted.length === 0 && !existsSync(join(dir, "commits", String(i + 1)))) {
        throw new CaseError(`${at}: no commits/${i + 1}/ folder and nothing deleted`);
      }
      return { message: c.message, deleted };
    });
    const expect = expectOf(raw.expect, commits.length);

    let review: unknown = null;
    if (existsSync(join(dir, "review.json"))) {
      review = await readJson(join(dir, "review.json"), "review.json");
      const problems = validateReview(review);
      if (problems.length > 0) {
        const first = (formatProblems(problems, "review.json").split("\n")[0] ?? "").replace(
          /^draft: /,
          "",
        );
        throw new CaseError(`review.json: not a valid review: ${first}`);
      }
    }
    let ticket: TicketRecord | null = null;
    if (existsSync(join(dir, "ticket.json"))) {
      const record = await readTicketRecord(join(dir, "ticket.json"), "ticket.json");
      if (typeof record === "string") throw new CaseError(record);
      if (expect.ticket?.key !== record.key) {
        throw new CaseError(`ticket.json: key ${record.key} is not expect.ticket.key`);
      }
      ticket = record;
    }
    if ((ticket !== null) !== (expect.reason !== undefined)) {
      throw new CaseError(
        ticket === null ? "expect.reason needs a ticket.json" : "ticket.json needs expect.reason",
      );
    }
    const config = existsSync(join(dir, "config.yml"))
      ? await readFile(join(dir, "config.yml"), "utf8")
      : null;
    return {
      repo,
      name,
      description: raw.description,
      branch: raw.branch,
      commits,
      config,
      review,
      ticket,
      expect,
    };
  } catch (e) {
    if (e instanceof CaseError) throw new CaseError(`${label}: ${e.message}`);
    throw e;
  }
}
