import { Ajv2020 } from "ajv/dist/2020.js";
import diagramSchema from "../../../schemas/diagram.v1.json" with { type: "json" };
import type { DraftProblem } from "../review/check.ts";
import { schemaProblems } from "../review/errors.ts";
import { DIAGRAM_KINDS, type DiagramKind } from "./types.ts";

const ajv = new Ajv2020({ strict: true, allErrors: true, verbose: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
ajv.addSchema(diagramSchema);
const whole = ajv.getSchema(diagramSchema.$id);
const variants = Object.fromEntries(
  DIAGRAM_KINDS.map((k) => [k, ajv.getSchema(`${diagramSchema.$id}#/$defs/${k}`)]),
) as Record<DiagramKind, ReturnType<typeof ajv.getSchema>>;

/**
 * Problems of a diagram against its schema; none when it is valid. A value whose `kind` is known
 * is checked against that kind only, so a mistake gives that kind's errors and not one set per
 * kind.
 */
export function validateDiagram(value: unknown): DraftProblem[] {
  const kind = (value as { kind?: unknown } | null)?.kind;
  const validate =
    typeof kind === "string" && (DIAGRAM_KINDS as readonly string[]).includes(kind)
      ? variants[kind as DiagramKind]
      : whole;
  if (!validate) throw new Error("diagram schema did not compile");
  return validate(value) ? [] : schemaProblems(validate.errors ?? []);
}
