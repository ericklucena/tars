import { Ajv2020 } from "ajv/dist/2020.js";
import reviewSchema from "../../../schemas/review.v1.json" with { type: "json" };
import draftSchema from "../../../schemas/review-draft.v1.json" with { type: "json" };
import type { DraftProblem } from "./check.ts";
import { schemaProblems } from "./errors.ts";

const ajv = new Ajv2020({ strict: true, allErrors: true, verbose: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
const draft = ajv.compile(draftSchema);
const review = ajv.compile(reviewSchema);

/** Problems of a draft against its schema; none when it is valid. */
export function validateDraft(value: unknown): DraftProblem[] {
  return draft(value) ? [] : schemaProblems(draft.errors ?? []);
}

/** Problems of a built review against the review schema; any is a bug in the script. */
export function validateReview(value: unknown): DraftProblem[] {
  return review(value) ? [] : schemaProblems(review.errors ?? []);
}
