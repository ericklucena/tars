import { Ajv2020 } from "ajv/dist/2020.js";
import documentSchema from "../../../schemas/document.v1.json" with { type: "json" };
import draftSchema from "../../../schemas/document-draft.v1.json" with { type: "json" };
import fileSchema from "../../../schemas/document-file.v1.json" with { type: "json" };
import { validateDiagram } from "../diagram/validate.ts";
import type { DraftProblem } from "../review/check.ts";
import { schemaProblems } from "../review/errors.ts";
import { DIAGRAM_KEY, DOCUMENT_KINDS, type DocumentKind } from "./types.ts";

const ajv = new Ajv2020({ strict: true, allErrors: true, verbose: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
ajv.addSchema(documentSchema);
const whole = ajv.getSchema(documentSchema.$id);
const variants = Object.fromEntries(
  DOCUMENT_KINDS.map((k) => [k, ajv.getSchema(`${documentSchema.$id}#/$defs/${k}`)]),
) as Record<DocumentKind, ReturnType<typeof ajv.getSchema>>;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Problems of a document against its schema, then of its diagram (`flow` of an explanation,
 * `architecture` of a guide) against the diagram schema (paths `flow.diagram.…`). A value whose `kind` is known is checked against that kind
 * only.
 */
export function validateDocument(value: unknown): DraftProblem[] {
  const kind = (value as { kind?: unknown } | null)?.kind;
  const validate =
    typeof kind === "string" && (DOCUMENT_KINDS as readonly string[]).includes(kind)
      ? variants[kind as DocumentKind]
      : whole;
  if (!validate) throw new Error("document schema did not compile");
  const own = validate(value) ? [] : schemaProblems(validate.errors ?? []);
  const known = typeof kind === "string" && (DOCUMENT_KINDS as readonly string[]).includes(kind);
  const key = known ? DIAGRAM_KEY[kind as DocumentKind] : "flow";
  if (key === undefined) return own;
  const holder = isObject(value) ? value[key] : undefined;
  const diagram = isObject(holder) ? holder.diagram : undefined;
  if (!isObject(diagram)) return own;
  const inner = validateDiagram(diagram).map((p) => ({
    path: p.path === "" ? `${key}.diagram` : `${key}.diagram.${p.path}`,
    message: p.message,
  }));
  return [...own, ...inner];
}

const draft = ajv.compile(draftSchema);
const file = ajv.compile(fileSchema);

/** The problems of an object's `document` key, with the key in the path. */
function inner(value: unknown): DraftProblem[] {
  const d = isObject(value) ? value.document : undefined;
  if (!isObject(d)) return [];
  return validateDocument(d).map((p) => ({
    path: p.path === "" ? "document" : `document.${p.path}`,
    message: p.message,
  }));
}

/** Problems of a draft: its own keys first, then its document. */
export function validateDocumentDraft(value: unknown): DraftProblem[] {
  const own = draft(value) ? [] : schemaProblems(draft.errors ?? []);
  return [...own, ...inner(value)];
}

/** Problems of a built file; any is a bug in the script. */
export function validateDocumentFile(value: unknown): DraftProblem[] {
  const own = file(value) ? [] : schemaProblems(file.errors ?? []);
  return [...own, ...inner(value)];
}
