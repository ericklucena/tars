import { localIso } from "../review/draft.ts";
import { cleanText, clip } from "./text.ts";
import {
  DESCRIPTION_MARKER,
  TICKET_LIMITS,
  TICKET_SCHEMA_VERSION,
  type TicketInput,
  type TicketRecord,
} from "./types.ts";
import { validateTicketRecord } from "./validate.ts";

const oneLine = (text: string): string => cleanText(text).replace(/\s*\n\s*/g, " ");

const name = (text: string): string => {
  const line = clip(oneLine(text), TICKET_LIMITS.name, "…").text;
  return line === "" ? "unknown" : line;
};

function labels(raw: string[]): string[] {
  const out: string[] = [];
  for (const label of raw) {
    const one = clip(oneLine(label), TICKET_LIMITS.label, "…").text;
    if (one !== "" && !out.includes(one)) out.push(one);
    if (out.length === TICKET_LIMITS.labels) break;
  }
  return out;
}

/** The record the `ticket` script saves and prints. Bounded and validated; invalid is a bug. */
export function buildTicketRecord(
  input: TicketInput,
  ctx: { now: Date; version: string },
): TicketRecord {
  const description = clip(
    cleanText(input.descriptionText),
    TICKET_LIMITS.description,
    DESCRIPTION_MARKER,
  );
  const acceptance = clip(
    cleanText(input.acceptanceText ?? ""),
    TICKET_LIMITS.acceptance,
    DESCRIPTION_MARKER,
  );
  const record: TicketRecord = {
    schemaVersion: TICKET_SCHEMA_VERSION,
    tool: { name: "tars", version: ctx.version },
    key: clip(oneLine(input.key), TICKET_LIMITS.key, "…").text,
    url: input.url === null ? null : cleanText(input.url),
    fetchedAt: localIso(ctx.now),
    summary: clip(oneLine(input.summary), TICKET_LIMITS.summary, "…").text,
    issueType: name(input.issueType),
    status: name(input.status),
    labels: labels(input.labels),
    description: description.text,
    acceptance: acceptance.text,
    truncated: description.clipped || acceptance.clipped,
  };
  const problems = validateTicketRecord(record);
  if (problems.length > 0) {
    throw new Error(
      `ticket record is not valid: ${problems.map((p) => `${p.path} ${p.message}`).join("; ")}`,
    );
  }
  return record;
}
