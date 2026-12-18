import { readFile } from "node:fs/promises";
import type { TicketRecord } from "./types.ts";
import { validateTicketRecord } from "./validate.ts";

/** A saved ticket record read from `real` and validated, or the problem as text (`given` names it). */
export async function readTicketRecord(
  real: string,
  given: string,
): Promise<TicketRecord | string> {
  let value: unknown;
  try {
    value = JSON.parse(await readFile(real, "utf8"));
  } catch (e) {
    return `cannot read ${given}: ${(e as Error).message}`;
  }
  const bad = validateTicketRecord(value)[0];
  return bad === undefined ? (value as TicketRecord) : `${given}: ${bad.path} ${bad.message}`;
}
