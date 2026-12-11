import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { SEVERITIES, type Severity } from "../../core/guidelines/rules.ts";
import { parseFindingRuleRef } from "../../core/review/rule-ref.ts";

/** One seeded defect (`expected`) or one fair finding that was not seeded (`acceptable`). */
export interface CaseEntry {
  id: string;
  /** Always set for a seed; optional for an acceptable entry (any severity then matches). */
  severity?: Severity;
  file: string;
  startLine: number;
  endLine: number;
  side: "new" | "old";
  evidence: string;
  rules: string[];
  summary: string;
}

export interface EvalCase {
  repo: string;
  name: string;
  description: string;
  deleted: string[];
  expected: CaseEntry[];
  acceptable: CaseEntry[];
}

export class CaseError extends Error {}

const TOP_KEYS = ["description", "deleted", "expected", "acceptable"];
const ENTRY_KEYS = [
  "id",
  "severity",
  "file",
  "startLine",
  "endLine",
  "side",
  "evidence",
  "rules",
  "summary",
];

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isLine = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1;
const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

function entry(raw: unknown, where: string, prefix: "E" | "A"): CaseEntry {
  if (!isObject(raw)) throw new CaseError(`${where}: must be an object`);
  for (const key of Object.keys(raw)) {
    if (!ENTRY_KEYS.includes(key)) throw new CaseError(`${where}: unknown key ${key}`);
  }
  const { id, severity, file, startLine, endLine, side, evidence, rules, summary } = raw;
  if (typeof id !== "string" || !new RegExp(`^${prefix}[1-9][0-9]*$`).test(id)) {
    throw new CaseError(`${where}.id: must look like ${prefix}1, ${prefix}2, …`);
  }
  const at = `${where} (${id})`;
  if (severity === undefined ? prefix === "E" : !SEVERITIES.includes(severity as Severity)) {
    throw new CaseError(`${at}.severity: must be one of ${SEVERITIES.join(", ")}`);
  }
  if (!isText(file) || file.startsWith("/") || file.split("/").includes("..")) {
    throw new CaseError(`${at}.file: must be a project-relative path`);
  }
  if (!isLine(startLine) || !isLine(endLine)) {
    throw new CaseError(`${at}: startLine and endLine must be whole numbers from 1`);
  }
  if (startLine > endLine) throw new CaseError(`${at}: startLine is after endLine`);
  if (side !== "new" && side !== "old") throw new CaseError(`${at}.side: must be new or old`);
  if (!isText(evidence)) throw new CaseError(`${at}.evidence: must be text`);
  if (!isText(summary) || summary.includes("\n")) {
    throw new CaseError(`${at}.summary: must be one line of text`);
  }
  if (!Array.isArray(rules) || rules.length === 0) {
    throw new CaseError(`${at}.rules: must list at least one rule reference`);
  }
  for (const rule of rules) {
    if (typeof rule !== "string" || parseFindingRuleRef(rule)?.kind !== "profile") {
      throw new CaseError(`${at}.rules: not a bundled rule reference: ${String(rule)}`);
    }
  }
  const out: CaseEntry = {
    id,
    file,
    startLine,
    endLine,
    side,
    evidence,
    rules: rules as string[],
    summary,
  };
  if (severity !== undefined) out.severity = severity as Severity;
  return out;
}

function entries(raw: unknown, key: string, prefix: "E" | "A"): CaseEntry[] {
  if (raw === undefined && prefix === "A") return [];
  if (!Array.isArray(raw)) throw new CaseError(`${key}: must be a list`);
  return raw.map((r, i) => entry(r, `${key}[${i}]`, prefix));
}

/** Reads and checks `<casesDir>/<repo>/<name>/case.json`. Errors name `<repo>/<name>/case.json`. */
export async function loadCase(casesDir: string, repo: string, name: string): Promise<EvalCase> {
  const label = `${repo}/${name}/case.json`;
  try {
    let raw: unknown;
    try {
      raw = JSON.parse(await readFile(join(casesDir, repo, name, "case.json"), "utf8"));
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      throw new CaseError(code === "ENOENT" ? "no case.json" : "not valid JSON");
    }
    if (!isObject(raw)) throw new CaseError("must be an object");
    for (const key of Object.keys(raw)) {
      if (!TOP_KEYS.includes(key)) throw new CaseError(`unknown key ${key}`);
    }
    if (!isText(raw.description) || raw.description.includes("\n")) {
      throw new CaseError("description: must be one line of text");
    }
    const deleted = raw.deleted ?? [];
    if (!Array.isArray(deleted) || !deleted.every(isText)) {
      throw new CaseError("deleted: must be a list of paths");
    }
    const expected = entries(raw.expected, "expected", "E");
    const acceptable = entries(raw.acceptable, "acceptable", "A");
    const ids = [...expected, ...acceptable].map((e) => e.id);
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup) throw new CaseError(`duplicate id ${dup}`);
    return {
      repo,
      name,
      description: raw.description,
      deleted: deleted as string[],
      expected,
      acceptable,
    };
  } catch (e) {
    if (e instanceof CaseError) throw new CaseError(`${label}: ${e.message}`);
    throw e;
  }
}

/** Every `<repo>/<case>` folder under `casesDir`, sorted. */
export async function listCases(casesDir: string): Promise<{ repo: string; name: string }[]> {
  const out: { repo: string; name: string }[] = [];
  const dirs = async (path: string) =>
    (await readdir(path, { withFileTypes: true }))
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
  for (const repo of (await dirs(casesDir)).sort()) {
    for (const name of (await dirs(join(casesDir, repo))).sort()) out.push({ repo, name });
  }
  return out;
}
