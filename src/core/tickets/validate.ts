import { Ajv2020 } from "ajv/dist/2020.js";
import ticketSchema from "../../../schemas/ticket.v1.json" with { type: "json" };
import type { DraftProblem } from "../review/check.ts";
import { schemaProblems } from "../review/errors.ts";

const ajv = new Ajv2020({ strict: true, allErrors: true, verbose: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
const record = ajv.compile(ticketSchema);

/** Problems of a built record against its schema; any is a bug in the script. */
export function validateTicketRecord(value: unknown): DraftProblem[] {
  return record(value) ? [] : schemaProblems(record.errors ?? []);
}
