export const TICKET_SCHEMA_VERSION = "1.1";

/** The bounds of a ticket record, in Unicode code points. `schemas/ticket.v1.json` repeats them. */
export const TICKET_LIMITS = {
  key: 50,
  summary: 300,
  name: 100,
  label: 60,
  labels: 20,
  description: 6000,
  acceptance: 6000,
} as const;

/** The marker a cut description ends with, spaces included in its length. */
export const DESCRIPTION_MARKER = " […]";

export interface TicketRecord {
  schemaVersion: string;
  tool: { name: "tars"; version: string };
  key: string;
  url: string | null;
  /** Local time with its offset. */
  fetchedAt: string;
  summary: string;
  issueType: string;
  status: string;
  labels: string[];
  description: string;
  /** The acceptance-criteria field as plain text; empty when none is configured or it is blank. Absent in a 1.0 record. */
  acceptance?: string;
  truncated: boolean;
}

/** What the `ticket` script pulls out of Jira's reply; plain strings, not yet bounded. */
export interface TicketInput {
  key: string;
  url: string | null;
  summary: string;
  issueType: string;
  status: string;
  labels: string[];
  descriptionText: string;
  /** The configured acceptance-criteria field as text; empty or absent when there is none. */
  acceptanceText?: string;
}
