import type { TicketRecord } from "./types.ts";

/** The states of a ticket read that gave no record. */
export type TicketUnavailable =
  | "no-key"
  | "no-credentials"
  | "credentials-unsafe"
  | "credentials-invalid"
  | "rejected"
  | "not-found"
  | "unreachable";

export type TicketState = "read" | TicketUnavailable;

export type TicketOutcome =
  | { state: "read"; record: TicketRecord }
  | { state: TicketUnavailable; reason?: string };

/** Reads one ticket. The Jira adapter implements it; core never imports the adapter. */
export interface TicketReader {
  read(key: string): Promise<TicketOutcome>;
}

/** What fills the `<…>` of a message. */
export interface MessageArgs {
  key?: string;
  /** The credentials file path, for `credentials-unsafe`. */
  path?: string;
  /** The HTTP status or the reason, for `unreachable`. */
  reason?: string;
}

const SETUP = "See the Jira setup in the README.";

const PREFIX = "Tickets are not read: ";

/** A state's message without its `Tickets are not read: ` lead, for a line that says it already. */
export function ticketReason(state: TicketState, args: MessageArgs = {}): string {
  const message = ticketMessage(state, args);
  return message.startsWith(PREFIX) ? message.slice(PREFIX.length) : message;
}

/** The line a caller may show for a state. It never holds the token, the email or the cloud id. */
export function ticketMessage(state: TicketState, args: MessageArgs = {}): string {
  const key = args.key ?? "";
  switch (state) {
    case "read":
      return `Ticket ${key} read.`;
    case "no-key":
      return "No ticket key found, so no ticket was read.";
    case "no-credentials":
      return `Tickets are not read: no Jira credentials. ${SETUP}`;
    case "credentials-unsafe":
      return `Tickets are not read: the credentials file is readable by other users. Run chmod 600 ${args.path ?? ""}.`;
    case "credentials-invalid":
      return `Tickets are not read: the credentials file is not valid. ${SETUP}`;
    case "rejected":
      return `Tickets are not read: Jira rejected the token. It may have expired or lack the read:jira-work scope. Create a new token and replace the credentials file (see the Jira setup in the README).`;
    case "not-found":
      return `Ticket ${key} was not found. It may not exist, you may not have access, or the cloudId in the credentials file may be wrong.`;
    case "unreachable":
      return `Tickets are not read: Jira could not be reached (${args.reason ?? "unknown"}).`;
  }
}
