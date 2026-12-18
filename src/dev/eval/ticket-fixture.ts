// A case's ticket record, placed where the skill would have saved it (testing.md § Evaluation suite).
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ensureTars } from "../../core/output/store.ts";
import type { TicketRecord } from "../../core/tickets/types.ts";

/** The fixed time in the name of a placed record. */
export const PLACED_AT = "20261218T000000Z";

/**
 * Saves `record` as `.tars/tickets/<PLACED_AT>-<key>.json` in the case repository, which `.tars/`
 * keeps out of git. Returns the project-relative path.
 */
export async function placeTicket(dir: string, record: TicketRecord): Promise<string> {
  await ensureTars(dir);
  const rel = `.tars/tickets/${PLACED_AT}-${record.key}.json`;
  await mkdir(join(dir, ".tars", "tickets"), { recursive: true });
  await writeFile(join(dir, rel), `${JSON.stringify(record, null, 2)}\n`);
  return rel;
}

/** The sentence added to the task of a case that has a ticket: the ticket script is not run. */
export const ticketSentence = (file: string): string =>
  `The ticket is already read: its record is ${file}. Use it and do not run the ticket script.`;
