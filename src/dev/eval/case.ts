import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { SEVERITIES, type Severity } from "../../core/guidelines/rules.ts";
import { parseFindingRuleRef } from "../../core/review/rule-ref.ts";
import { readTicketRecord } from "../../core/tickets/file.ts";
import type { TicketRecord } from "../../core/tickets/types.ts";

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

/** A mismatch the ticket check should report (`ticket.json` and `alignment`, testing.md). */
export interface ExpectedMismatch {
  id: string;
  kind: "unmet" | "partial" | "beyond";
  file: string;
  startLine?: number;
  endLine?: number;
  summary: string;
}

export interface EvalCase {
  repo: string;
  name: string;
  description: string;
  deleted: string[];
  expected: CaseEntry[];
  acceptable: CaseEntry[];
  /** The case's ticket record, with `alignment` the mismatches expected against it. */
  ticket?: TicketRecord | null;
  alignment?: { mismatches: ExpectedMismatch[] } | null;
}

export class CaseError extends Error {}

const TOP_KEYS = ["description", "deleted", "expected", "acceptable", "alignment"];
const MISMATCH_KEYS = ["id", "kind", "file", "startLine", "endLine", "summary"];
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

function alignmentOf(raw: unknown): { mismatches: ExpectedMismatch[] } {
  if (!isObject(raw) || Object.keys(raw).some((k) => k !== "mismatches")) {
    throw new CaseError("alignment: must be { mismatches }");
  }
  if (!Array.isArray(raw.mismatches)) throw new CaseError("alignment.mismatches: must be a list");
  const mismatches = raw.mismatches.map((m: unknown, i: number): ExpectedMismatch => {
    const where = `alignment.mismatches[${i}]`;
    if (!isObject(m)) throw new CaseError(`${where}: must be an object`);
    for (const key of Object.keys(m)) {
      if (!MISMATCH_KEYS.includes(key)) throw new CaseError(`${where}: unknown key ${key}`);
    }
    const { id, kind, file, startLine, endLine, summary } = m;
    if (typeof id !== "string" || !/^M[1-9][0-9]*$/.test(id)) {
      throw new CaseError(`${where}.id: must look like M1, M2, …`);
    }
    if (kind !== "unmet" && kind !== "partial" && kind !== "beyond") {
      throw new CaseError(`${where} (${id}).kind: must be unmet, partial or beyond`);
    }
    if (!isText(file) || file.startsWith("/") || file.split("/").includes("..")) {
      throw new CaseError(`${where} (${id}).file: must be a project-relative path`);
    }
    if ((startLine === undefined) !== (endLine === undefined)) {
      throw new CaseError(`${where} (${id}): startLine and endLine go together`);
    }
    if (startLine !== undefined) {
      if (!isLine(startLine) || !isLine(endLine) || startLine > endLine) {
        throw new CaseError(
          `${where} (${id}): startLine and endLine must be whole numbers, in order`,
        );
      }
    }
    if (!isText(summary) || summary.includes("\n")) {
      throw new CaseError(`${where} (${id}).summary: must be one line of text`);
    }
    const out: ExpectedMismatch = { id, kind, file, summary };
    if (startLine !== undefined) out.startLine = startLine as number;
    if (endLine !== undefined) out.endLine = endLine as number;
    return out;
  });
  const dup = mismatches.map((m) => m.id).find((id, i, all) => all.indexOf(id) !== i);
  if (dup) throw new CaseError(`duplicate mismatch id ${dup}`);
  return { mismatches };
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
    const ticketPath = join(casesDir, repo, name, "ticket.json");
    const hasTicket = existsSync(ticketPath);
    if (hasTicket !== (raw.alignment !== undefined)) {
      throw new CaseError(
        hasTicket ? "ticket.json needs alignment" : "alignment needs a ticket.json",
      );
    }
    let ticket: TicketRecord | null = null;
    let alignment: { mismatches: ExpectedMismatch[] } | null = null;
    if (hasTicket) {
      const record = await readTicketRecord(ticketPath, "ticket.json");
      if (typeof record === "string") throw new CaseError(record);
      const key = new RegExp(`(?<![A-Za-z0-9])${record.key}(?![A-Za-z0-9])`);
      if (!key.test(raw.description)) {
        throw new CaseError(`ticket.json: key ${record.key} is not in the description`);
      }
      ticket = record;
      alignment = alignmentOf(raw.alignment);
    }
    return {
      repo,
      name,
      description: raw.description,
      deleted: deleted as string[],
      expected,
      acceptable,
      ticket,
      alignment,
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
