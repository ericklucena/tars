import { readFile } from "node:fs/promises";
import { BASELINE } from "../guidelines/resolve.ts";
import { parseRuleFile } from "../guidelines/rules.ts";
import type { Resolved, Source } from "../guidelines/types.ts";
import type { ChangedFile, Target } from "../target/resolve.ts";
import type { Draft, DraftFinding } from "./draft.ts";
import { missingPiece } from "./evidence.ts";
import { parseFindingRuleRef } from "./rule-ref.ts";
import type { CodeSource, Hunk, Side } from "./source.ts";
import type { NotReviewed } from "./types.ts";

export interface DraftProblem {
  /** `findings[2].location.side` form. */
  path: string;
  message: string;
}

const LIST_MAX = 8;
const list = (names: string[]): string =>
  names.length > LIST_MAX ? `${names.slice(0, LIST_MAX).join(", ")}, …` : names.join(", ");
const squash = (text: string): string => text.replace(/\s+/g, " ").trim();

/** Reads each file once, however many findings cite it. */
function cachedReader(read: (path: string) => Promise<string>) {
  const cache = new Map<string, Promise<string | null>>();
  return (path: string): Promise<string | null> => {
    let hit = cache.get(path);
    if (!hit) {
      hit = read(path).catch(() => null);
      cache.set(path, hit);
    }
    return hit;
  };
}

function locationProblems(
  f: DraftFinding,
  at: string,
  files: Map<string, ChangedFile>,
  notReviewed: Set<string>,
): DraftProblem[] {
  const out: DraftProblem[] = [];
  const { file, startLine, endLine, side } = f.location;
  const changed = files.get(file);
  if (!changed) {
    out.push({ path: `${at}.location.file`, message: `${file} is not changed by this target` });
  } else {
    if (notReviewed.has(file)) {
      out.push({ path: `${at}.location.file`, message: `${file} is listed as not reviewed` });
    }
    if (startLine !== undefined && changed.binary) {
      out.push({ path: `${at}.location`, message: `${file} is binary: remove the lines` });
    }
    if (side === "old" && changed.status === "added") {
      out.push({ path: `${at}.location.side`, message: `${file} is added: use new` });
    }
    if (side === "new" && changed.status === "deleted") {
      out.push({ path: `${at}.location.side`, message: `${file} is deleted: use old` });
    }
  }
  if (startLine !== undefined && endLine !== undefined && startLine > endLine) {
    out.push({
      path: `${at}.location`,
      message: `startLine ${startLine} is after endLine ${endLine}`,
    });
  }
  if (f.suggestion?.code !== undefined && (startLine === undefined || side !== "new")) {
    out.push({
      path: `${at}.suggestion.code`,
      message: "needs lines on the new side",
    });
  }
  return out;
}

/** The lines a hunk holds on one side; none for a hunk that has no line there. */
function span(h: Hunk, side: Side): [number, number] | null {
  const [start, count] = side === "new" ? [h.newStart, h.newLines] : [h.oldStart, h.oldLines];
  return count > 0 ? [start, start + count - 1] : null;
}

const range = (a: number, b: number): string => (a === b ? `${a}` : `${a}–${b}`);

async function hunkProblems(
  f: DraftFinding,
  at: string,
  changed: ChangedFile,
  source: CodeSource,
): Promise<DraftProblem[]> {
  const { file, startLine, endLine, side } = f.location;
  if (startLine === undefined || endLine === undefined || side === undefined) return [];
  const spans = (await source.hunks(changed)).map((h) => span(h, side)).filter((s) => s !== null);
  if (spans.some(([a, b]) => a <= startLine && endLine <= b)) return [];
  const where =
    spans.length > 0 ? spans.map(([a, b]) => range(a, b)).join(", ") : `none on the ${side} side`;
  const lines =
    startLine === endLine
      ? `line ${startLine} (${side} side) is`
      : `lines ${range(startLine, endLine)} (${side} side) are`;
  return [
    {
      path: `${at}.location`,
      message: `${lines} not inside one hunk of ${file} (hunks: ${where}); narrow the range, or drop the lines to make the finding about the whole file`,
    },
  ];
}

const COPY_EXACTLY = "copy the code exactly, and write … where you leave something out";

async function evidenceProblems(
  f: DraftFinding,
  at: string,
  changed: ChangedFile,
  source: CodeSource,
): Promise<DraftProblem[]> {
  if (changed.binary) return [];
  const { file, startLine, side } = f.location;
  const where: Side =
    startLine !== undefined && side ? side : changed.status === "deleted" ? "old" : "new";
  const text = await source.text(file, where);
  if (text === null) {
    return [{ path: `${at}.evidence`, message: `cannot read ${file} (${where} side)` }];
  }
  const piece = missingPiece(f.evidence, text);
  if (piece === undefined) return [];
  return [
    {
      path: `${at}.evidence`,
      message: `not found in ${file} (${where} side): "${piece}"; ${COPY_EXACTLY}`,
    },
  ];
}

export const lineCount = (text: string): number =>
  text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0);

/** A place in the new version of the project: lines optional, evidence always. */
export interface Place {
  file: string;
  startLine?: number;
  endLine?: number;
  evidence: string;
}

/** Where a place's problems are reported: the path of its file, its lines and its evidence. */
export interface PlacePaths {
  file: string;
  lines: string;
  evidence: string;
}

/**
 * The checks of a place read in the new version: the file exists, the lines are in order and
 * inside it, and the evidence is in it. Used for a finding's related places and a test gap's
 * location.
 */
export async function placeProblems(
  r: Place,
  paths: PlacePaths,
  source: CodeSource,
): Promise<DraftProblem[]> {
  const out: DraftProblem[] = [];
  const text = await source.text(r.file, "new");
  if (text === null) {
    return [{ path: paths.file, message: `${r.file} does not exist in this version` }];
  }
  if (r.startLine !== undefined && r.endLine !== undefined) {
    const total = lineCount(text);
    if (r.startLine > r.endLine) {
      out.push({
        path: paths.lines,
        message: `startLine ${r.startLine} is after endLine ${r.endLine}`,
      });
    } else if (r.endLine > total) {
      out.push({
        path: paths.lines,
        message: `endLine ${r.endLine} is past the end of ${r.file} (${total} lines)`,
      });
    }
  }
  const piece = missingPiece(r.evidence, text);
  if (piece !== undefined) {
    out.push({
      path: paths.evidence,
      message: `not found in ${r.file}: "${piece}"; ${COPY_EXACTLY}`,
    });
  }
  return out;
}

async function relatedProblems(
  f: DraftFinding,
  at: string,
  source: CodeSource,
): Promise<DraftProblem[]> {
  const out: DraftProblem[] = [];
  for (const [j, r] of (f.related ?? []).entries()) {
    const here = `${at}.related[${j}]`;
    out.push(
      ...(await placeProblems(
        r,
        { file: `${here}.file`, lines: here, evidence: `${here}.evidence` },
        source,
      )),
    );
  }
  return out;
}

async function ruleProblems(
  f: DraftFinding,
  at: string,
  layers: Resolved["layers"],
  stacks: string[],
  read: (path: string) => Promise<string | null>,
): Promise<DraftProblem[]> {
  const ref = parseFindingRuleRef(f.rule);
  if (!ref) return []; // the schema reports a rule that breaks the grammar
  const rule = `${at}.rule`;
  const sources = layers.flatMap((l) => l.sources);
  if (ref.kind === "project") {
    const project = layers.find((l) => l.layer === "project")?.sources ?? [];
    const source = project.find((s) => s.id === ref.sourceId);
    if (!source) {
      return [
        {
          path: rule,
          message: `${ref.sourceId} is not a project guideline source (sources: ${list(project.map((s) => s.id))})`,
        },
      ];
    }
    if (f.ruleText !== undefined) {
      const text = await read(source.path);
      if (text === null || !squash(text).includes(squash(f.ruleText))) {
        return [
          {
            path: `${at}.ruleText`,
            message: `not found in ${source.id}; quote the sentence exactly`,
          },
        ];
      }
    }
    return [];
  }
  const { folder, area, id } = ref;
  if (folder !== BASELINE && !stacks.includes(folder)) {
    return [
      {
        path: rule,
        message: `${folder} is not a stack of this project (stacks: ${stacks.length ? list(stacks) : "none"})`,
      },
    ];
  }
  const wanted = `tars:profiles/${folder}/${area}.md`;
  const bundled = sources.filter((s: Source) => s.id.startsWith(`tars:profiles/${folder}/`));
  const source = bundled.find((s) => s.id === wanted);
  if (!source) {
    const names = bundled.map((s) =>
      s.id.slice(`tars:profiles/${folder}/`.length).replace(/\.md$/, ""),
    );
    return [{ path: rule, message: `no rule file ${folder}/${area} (files: ${list(names)})` }];
  }
  if (id === undefined) return []; // baseline/general
  const text = await read(source.path);
  const parsed = text === null ? undefined : parseRuleFile(text).file;
  if (!parsed?.rules.some((r) => r.id === id)) {
    const ids = parsed?.rules.map((r) => r.id) ?? [];
    return [{ path: rule, message: `no rule ${id} in ${folder}/${area} (rules: ${list(ids)})` }];
  }
  return [];
}

/**
 * The checks of the entries a draft adds to `notReviewed`: the path is changed by the target and
 * not already listed by the scope or twice, and the reason is `not-reached`.
 */
export function notReviewedProblems(
  entries: NotReviewed[],
  files: Map<string, ChangedFile>,
  scoped: Map<string, NotReviewed>,
): DraftProblem[] {
  const out: DraftProblem[] = [];
  const seen = new Set<string>();
  for (const [i, n] of entries.entries()) {
    const at = `notReviewed[${i}].path`;
    const listed = scoped.get(n.path);
    if (!files.has(n.path)) {
      out.push({ path: at, message: `${n.path} is not changed by this target` });
    } else if (listed) {
      out.push({
        path: at,
        message: `${n.path} is already listed by the scope (${listed.reason})`,
      });
    } else if (seen.has(n.path)) {
      out.push({ path: at, message: `${n.path} is listed twice` });
    }
    seen.add(n.path);
    if (n.reason !== "not-reached") {
      out.push({
        path: `notReviewed[${i}].reason`,
        message:
          "the scope lists ignored, binary and too-large files; only not-reached belongs in the draft",
      });
    }
  }
  return out;
}

/**
 * The checks on the draft's `ticketAlignment` that a schema cannot express: a quick review
 * has none, a criterion is one of the compared items and goes with `unmet` and `partial` only, and
 * a location is a file that exists in the new version with its lines inside it.
 */
export async function alignmentProblems(draft: Draft, source: CodeSource): Promise<DraftProblem[]> {
  const given = draft.ticketAlignment;
  if (given === undefined) return [];
  if (draft.level === "quick") {
    return [
      {
        path: "ticketAlignment",
        message: "a quick review does not check the ticket; leave it out",
      },
    ];
  }
  if (given.status !== "checked") return [];
  const out: DraftProblem[] = [];
  for (const [i, m] of given.mismatches.entries()) {
    const at = `ticketAlignment.mismatches[${i}]`;
    if (m.kind === "beyond" && m.criterion !== undefined) {
      out.push({ path: `${at}.criterion`, message: "a beyond mismatch has no criterion" });
    }
    if (m.kind !== "beyond" && m.criterion === undefined) {
      out.push({ path: `${at}.criterion`, message: `a ${m.kind} mismatch names its criterion` });
    }
    if (m.criterion !== undefined && !given.compared.includes(m.criterion)) {
      out.push({
        path: `${at}.criterion`,
        message: "must be one of ticketAlignment.compared, copied exactly",
      });
    }
    const l = m.location;
    if (l === undefined) continue;
    const text = await source.text(l.file, "new");
    if (text === null) {
      out.push({
        path: `${at}.location.file`,
        message: `${l.file} does not exist in this version`,
      });
    } else if (l.startLine !== undefined && l.endLine !== undefined) {
      const total = lineCount(text);
      if (l.startLine > l.endLine) {
        out.push({
          path: `${at}.location`,
          message: `startLine ${l.startLine} is after endLine ${l.endLine}`,
        });
      } else if (l.endLine > total) {
        out.push({
          path: `${at}.location`,
          message: `endLine ${l.endLine} is past the end of ${l.file} (${total} lines)`,
        });
      }
    }
  }
  return out;
}

/**
 * The checks a schema cannot express. Run on a draft that passed its schema. `scope` is what
 * the review scope leaves out; `source` gives the hunks and file texts the diff checks read;
 * `read` gives a guideline file's text and is called at most once per path.
 */
export async function checkDraft(
  draft: Draft,
  target: Target,
  layers: Resolved["layers"],
  stacks: string[],
  scope: NotReviewed[],
  source: CodeSource,
  read: (path: string) => Promise<string> = (p) => readFile(p, "utf8"),
): Promise<DraftProblem[]> {
  const files = new Map(target.files.map((f) => [f.path, f]));
  const scoped = new Map(scope.map((n) => [n.path, n]));
  const notReviewed = new Set([...scoped.keys(), ...(draft.notReviewed ?? []).map((n) => n.path)]);
  const reader = cachedReader(read);
  const out: DraftProblem[] = [];

  for (const [i, f] of draft.findings.entries()) {
    const at = `findings[${i}]`;
    const located = locationProblems(f, at, files, notReviewed);
    out.push(...located);
    const changed = files.get(f.location.file);
    const badLocation = located.some((p) => p.path.startsWith(`${at}.location`));
    if (!badLocation && changed) {
      out.push(...(await hunkProblems(f, at, changed, source)));
      out.push(...(await evidenceProblems(f, at, changed, source)));
    }
    out.push(...(await relatedProblems(f, at, source)));
    out.push(...(await ruleProblems(f, at, layers, stacks, reader)));
    if (draft.level === "quick" && (f.severity === "minor" || f.severity === "nit")) {
      out.push({
        path: `${at}.severity`,
        message: `quick reports blockers and majors only (got ${f.severity})`,
      });
    }
    if (f.confidence === "low") {
      out.push({
        path: `${at}.confidence`,
        message: `${draft.level} reports high or medium confidence only (got low)`,
      });
    }
    if (draft.level !== "deep" && f.reviewer !== undefined) {
      out.push({ path: `${at}.reviewer`, message: "only deep reviews have reviewers" });
    }
    if (draft.level === "deep" && f.reviewer === undefined) {
      out.push({
        path: `${at}.reviewer`,
        message: "deep findings name the specialist that raised them",
      });
    }
  }
  if (draft.level === "quick" && draft.dropped > 0) {
    out.push({ path: "dropped", message: "quick has no verification pass; use 0" });
  }
  out.push(...notReviewedProblems(draft.notReviewed ?? [], files, scoped));
  out.push(...(await alignmentProblems(draft, source)));
  return out;
}
