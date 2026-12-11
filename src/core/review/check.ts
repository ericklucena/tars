import { readFile } from "node:fs/promises";
import { BASELINE } from "../guidelines/resolve.ts";
import { parseRuleFile } from "../guidelines/rules.ts";
import type { Resolved, Source } from "../guidelines/types.ts";
import type { ChangedFile, Target } from "../target/resolve.ts";
import type { Draft, DraftFinding } from "./draft.ts";
import { parseFindingRuleRef } from "./rule-ref.ts";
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
 * The checks a schema cannot express. Run on a draft that passed its schema. `scope` is what
 * the review scope leaves out; `read` gives a file's text and is called at most once per path.
 */
export async function checkDraft(
  draft: Draft,
  target: Target,
  layers: Resolved["layers"],
  stacks: string[],
  scope: NotReviewed[],
  read: (path: string) => Promise<string> = (p) => readFile(p, "utf8"),
): Promise<DraftProblem[]> {
  const files = new Map(target.files.map((f) => [f.path, f]));
  const scoped = new Map(scope.map((n) => [n.path, n]));
  const notReviewed = new Set([...scoped.keys(), ...(draft.notReviewed ?? []).map((n) => n.path)]);
  const reader = cachedReader(read);
  const out: DraftProblem[] = [];

  for (const [i, f] of draft.findings.entries()) {
    const at = `findings[${i}]`;
    out.push(...locationProblems(f, at, files, notReviewed));
    out.push(...(await ruleProblems(f, at, layers, stacks, reader)));
    if (draft.level === "quick" && (f.severity === "minor" || f.severity === "nit")) {
      out.push({
        path: `${at}.severity`,
        message: `quick reports blockers and majors only (got ${f.severity})`,
      });
    }
    if (draft.level !== "deep" && f.reviewer !== undefined) {
      out.push({ path: `${at}.reviewer`, message: "only deep reviews have reviewers" });
    }
  }
  if (draft.level === "quick" && draft.dropped > 0) {
    out.push({ path: "dropped", message: "quick has no verification pass; use 0" });
  }
  const seen = new Set<string>();
  for (const [i, n] of (draft.notReviewed ?? []).entries()) {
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
