// A test-gap evaluation case: `case.json` (testing.md § Test-gap evaluation).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { RISKS, type Risk } from "../../core/test-gaps/types.ts";
import { CaseError } from "./case.ts";

/** A gap the case seeds: untested code a report should name. */
export interface GapSeed {
  id: string;
  file: string;
  startLine: number;
  endLine: number;
  evidence: string;
  /** The accepted risks. */
  risks: Risk[];
  /** Project paths where a suggested test fits the stack's style. */
  testFiles: string[];
  summary: string;
}

/** Code no gap may name; without lines, the whole file. */
export interface NotGap {
  id: string;
  file: string;
  startLine?: number;
  endLine?: number;
  evidence?: string;
  summary: string;
}

export interface GapCase {
  repo: string;
  name: string;
  description: string;
  deleted: string[];
  expected: GapSeed[];
  notGaps: NotGap[];
}

const TOP_KEYS = ["description", "deleted", "expected", "notGaps"];
const SEED_KEYS = [
  "id",
  "file",
  "startLine",
  "endLine",
  "evidence",
  "risks",
  "testFiles",
  "summary",
];
const NOT_GAP_KEYS = ["id", "file", "startLine", "endLine", "evidence", "summary"];

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isLine = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1;
const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const isPath = (v: unknown): v is string =>
  isText(v) && !v.startsWith("/") && !v.split("/").includes("..");

function lines(raw: Record<string, unknown>, at: string): void {
  if (!isLine(raw.startLine) || !isLine(raw.endLine)) {
    throw new CaseError(`${at}: startLine and endLine must be whole numbers from 1`);
  }
  if (raw.startLine > raw.endLine) throw new CaseError(`${at}: startLine is after endLine`);
  if (!isText(raw.evidence)) throw new CaseError(`${at}.evidence: must be text`);
}

function entry(raw: unknown, where: string, prefix: "E" | "N"): GapSeed | NotGap {
  if (!isObject(raw)) throw new CaseError(`${where}: must be an object`);
  const keys = prefix === "E" ? SEED_KEYS : NOT_GAP_KEYS;
  for (const key of Object.keys(raw)) {
    if (!keys.includes(key)) throw new CaseError(`${where}: unknown key ${key}`);
  }
  if (typeof raw.id !== "string" || !new RegExp(`^${prefix}[1-9][0-9]*$`).test(raw.id)) {
    throw new CaseError(`${where}.id: must look like ${prefix}1, ${prefix}2, …`);
  }
  const at = `${where} (${raw.id})`;
  if (!isPath(raw.file)) throw new CaseError(`${at}.file: must be a project-relative path`);
  if (!isText(raw.summary) || raw.summary.includes("\n")) {
    throw new CaseError(`${at}.summary: must be one line of text`);
  }
  if (prefix === "N") {
    const some = ["startLine", "endLine", "evidence"].filter((k) => raw[k] !== undefined);
    if (some.length > 0) lines(raw, at);
    return raw as unknown as NotGap;
  }
  lines(raw, at);
  const { risks, testFiles } = raw;
  if (!Array.isArray(risks) || risks.length === 0 || !risks.every((r) => RISKS.includes(r))) {
    throw new CaseError(`${at}.risks: must list one or more of ${RISKS.join(", ")}`);
  }
  if (!Array.isArray(testFiles) || testFiles.length === 0 || !testFiles.every(isPath)) {
    throw new CaseError(`${at}.testFiles: must list one or more project-relative paths`);
  }
  return raw as unknown as GapSeed;
}

function list<T>(raw: unknown, key: string, prefix: "E" | "N", min: number): T[] {
  if (!Array.isArray(raw)) throw new CaseError(`${key}: must be a list`);
  if (raw.length < min) throw new CaseError(`${key}: must have at least ${min} entry`);
  return raw.map((r, i) => entry(r, `${key}[${i}]`, prefix) as T);
}

/** Reads and checks `<casesDir>/<repo>/<name>/case.json`. Errors name `<repo>/<name>/case.json`. */
export async function loadGapCase(casesDir: string, repo: string, name: string): Promise<GapCase> {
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
    const expected = list<GapSeed>(raw.expected, "expected", "E", 0);
    const notGaps = list<NotGap>(raw.notGaps, "notGaps", "N", 1);
    const ids = [...expected, ...notGaps].map((e) => e.id);
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup) throw new CaseError(`duplicate id ${dup}`);
    return {
      repo,
      name,
      description: raw.description,
      deleted: deleted as string[],
      expected,
      notGaps,
    };
  } catch (e) {
    if (e instanceof CaseError) throw new CaseError(`${label}: ${e.message}`);
    throw e;
  }
}
