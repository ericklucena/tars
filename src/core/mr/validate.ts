import { Ajv2020 } from "ajv/dist/2020.js";
import mrSchema from "../../../schemas/mr.v1.json" with { type: "json" };
import draftSchema from "../../../schemas/mr-draft.v1.json" with { type: "json" };
import type { DraftProblem } from "../review/check.ts";
import { schemaProblems } from "../review/errors.ts";

const ajv = new Ajv2020({ strict: true, allErrors: true, verbose: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
const draft = ajv.compile(draftSchema);
const mr = ajv.compile(mrSchema);

/** Problems of a draft against its schema; none when it is valid. */
export function validateMrDraft(value: unknown): DraftProblem[] {
  return draft(value) ? [] : schemaProblems(draft.errors ?? []);
}

/** Problems of a built description against its schema; any is a bug in the script. */
export function validateMr(value: unknown): DraftProblem[] {
  return mr(value) ? [] : schemaProblems(mr.errors ?? []);
}
