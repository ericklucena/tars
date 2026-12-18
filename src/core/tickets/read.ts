import { writeOutput } from "../output/store.ts";
import { type MessageArgs, type TicketReader, type TicketState, ticketMessage } from "./reader.ts";
import type { TicketRecord } from "./types.ts";

/** The line the `ticket` script prints. `record` only for `read`. */
export interface TicketLine {
  state: TicketState;
  message: string;
  record?: TicketRecord;
  /** Only for `read`: the saved record, project-relative and `/`-separated. */
  file?: string;
}

/**
 * Reads a ticket and, when it was read, saves the record as `.tars/tickets/<timestamp>-<key>.json`
 * before returning it, so a record that is shown is always on disk. Throws `OutputError` when it
 * cannot be written.
 */
export async function readAndSave(opts: {
  root: string;
  key: string;
  reader: TicketReader;
  now?: Date;
}): Promise<TicketLine> {
  const outcome = await opts.reader.read(opts.key);
  if (outcome.state !== "read") {
    const args: MessageArgs = { key: opts.key, reason: outcome.reason };
    return { state: outcome.state, message: ticketMessage(outcome.state, args) };
  }
  const written = await writeOutput({
    root: opts.root,
    type: "tickets",
    label: opts.key,
    files: [{ ext: "json", content: `${JSON.stringify(outcome.record, null, 2)}\n` }],
    now: opts.now,
  });
  return {
    state: "read",
    message: ticketMessage("read", { key: opts.key }),
    record: outcome.record,
    file: `${written.base}.json`,
  };
}
