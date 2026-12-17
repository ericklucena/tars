import { Ajv2020 } from "ajv/dist/2020.js";
import mrSchema from "../../../schemas/mr.v2.json" with { type: "json" };
import draftSchema from "../../../schemas/mr-draft.v2.json" with { type: "json" };
import { validateDiagram } from "../diagram/validate.ts";
import type { DraftProblem } from "../review/check.ts";
import { schemaProblems } from "../review/errors.ts";

const ajv = new Ajv2020({ strict: true, allErrors: true, verbose: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
const draft = ajv.compile(draftSchema);
const mr = ajv.compile(mrSchema);

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** The problems of each present diagram against the diagram schema, under `diagrams.<key>`. */
function diagramProblems(value: unknown): DraftProblem[] {
  const diagrams = isObject(value) ? value.diagrams : undefined;
  if (!isObject(diagrams)) return [];
  return (["approach", "before", "deployment"] as const).flatMap((key) => {
    const d = diagrams[key];
    if (!isObject(d)) return [];
    return validateDiagram(d).map((p) => ({
      path: p.path === "" ? `diagrams.${key}` : `diagrams.${key}.${p.path}`,
      message: p.message,
    }));
  });
}

/** The draft keys that may be left out; `null` is never their value. */
const OPTIONAL = [
  "changes",
  "knownIssues",
  "diagrams",
  "deployment",
  "screenshots",
  "reviewerGuide.skip",
  "reviewerGuide.questions",
  "testing.notes",
];
/** The optional lists: when present, at least one item. */
const OPTIONAL_LISTS = [
  "changes",
  "knownIssues",
  "screenshots",
  "reviewerGuide.skip",
  "reviewerGuide.questions",
];

/** The value at a dot path such as `reviewerGuide.skip`; `undefined` when it is not there. */
function valueAt(value: unknown, path: string): unknown {
  let at: unknown = value;
  for (const key of path.split(".")) {
    if (!isObject(at)) return undefined;
    at = at[key];
  }
  return at;
}

/** The hint for one problem, or the problem as it is (4.8: the one retry can fix them all). */
function hinted(p: DraftProblem, value: unknown): DraftProblem {
  const { path, message } = p;
  const add = (hint: string): DraftProblem => ({ path, message: `${message}; ${hint}` });
  if (path === "" && message === "missing key: reviewerGuide") {
    return add(
      'every draft has one, a small change too: "reviewerGuide": { "start": [{ "file": "<changed file>", "note": "<what to look at>" }], "focus": [] }',
    );
  }
  if (path === "" && message === "missing key: testing") {
    return add('every draft has one: "testing": { "evidence": [] } when there is no evidence');
  }
  if (path === "reviewerGuide" && message === "missing key: focus") {
    return add('write "focus": [] when nothing needs pointing at');
  }
  if (path === "testing" && message === "missing key: evidence") {
    return add('write "evidence": [] when there is none');
  }
  const v = path === "" ? undefined : valueAt(value, path);
  if (OPTIONAL.includes(path) && v === null) {
    return { path, message: "null; leave the key out when it does not apply" };
  }
  if (OPTIONAL_LISTS.includes(path) && Array.isArray(v) && v.length === 0) {
    return { path, message: "an empty list; leave the key out when there is nothing to list" };
  }
  if (path === "deployment" && typeof v !== "string") {
    return {
      path,
      message: "must be one Markdown string; write several steps as a list inside it",
    };
  }
  if (path === "diagrams" && isObject(v) && Object.keys(v).length === 0) {
    return add("leave the key out when there is no diagram");
  }
  return p;
}

/** Each problem with its hint, in order; one problem in, one out. */
export function withHints(problems: DraftProblem[], value: unknown): DraftProblem[] {
  return problems.map((p) => hinted(p, value));
}

/** Problems of a draft against its schema, then of its diagrams, with hints; none when valid. */
export function validateMrDraft(value: unknown): DraftProblem[] {
  const own = draft(value) ? [] : schemaProblems(draft.errors ?? []);
  return withHints([...own, ...diagramProblems(value)], value);
}

/** Problems of a built description against its schema; any is a bug in the script. */
export function validateMr(value: unknown): DraftProblem[] {
  const own = mr(value) ? [] : schemaProblems(mr.errors ?? []);
  return [...own, ...diagramProblems(value)];
}
