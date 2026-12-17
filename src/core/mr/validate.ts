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

/** Problems of a draft against its schema, then of its diagrams; none when it is valid. */
export function validateMrDraft(value: unknown): DraftProblem[] {
  const own = draft(value) ? [] : schemaProblems(draft.errors ?? []);
  return [...own, ...diagramProblems(value)];
}

/** Problems of a built description against its schema; any is a bug in the script. */
export function validateMr(value: unknown): DraftProblem[] {
  const own = mr(value) ? [] : schemaProblems(mr.errors ?? []);
  return [...own, ...diagramProblems(value)];
}
