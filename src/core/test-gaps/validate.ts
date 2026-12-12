import { Ajv2020 } from "ajv/dist/2020.js";
import reportSchema from "../../../schemas/test-gaps.v1.json" with { type: "json" };
import draftSchema from "../../../schemas/test-gaps-draft.v1.json" with { type: "json" };
import type { DraftProblem } from "../review/check.ts";
import { schemaProblems } from "../review/errors.ts";

const ajv = new Ajv2020({ strict: true, allErrors: true, verbose: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
const draft = ajv.compile(draftSchema);
const report = ajv.compile(reportSchema);

/** Problems of a draft against its schema; none when it is valid. */
export function validateTestGapsDraft(value: unknown): DraftProblem[] {
  return draft(value) ? [] : schemaProblems(draft.errors ?? []);
}

/** Problems of a built report against its schema; any is a bug in the script. */
export function validateTestGaps(value: unknown): DraftProblem[] {
  return report(value) ? [] : schemaProblems(report.errors ?? []);
}
