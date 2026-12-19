import type { TicketOutcome, TicketReader } from "../../core/tickets/reader.ts";
import { buildTicketRecord } from "../../core/tickets/record.ts";
import { adfToText } from "./adf.ts";
import type { Credentials } from "./credentials.ts";

export const API_BASE = "https://api.atlassian.com";
const FIELDS = "summary,description,issuetype,status,labels";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const nameOf = (v: unknown): string => (isObj(v) ? text(v.name) : "");

export interface JiraReaderOptions {
  credentials: Credentials;
  /** The T2 link of a key, or null without `tracker.baseUrl`. */
  url: (key: string) => string | null;
  version: string;
  /** `tracker.acceptanceField`: a custom field id whose text goes in the record's `acceptance`. */
  acceptanceField?: string;
  now?: () => Date;
  /** Only tests change these three; the script uses the defaults. */
  apiBase?: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

/** A configured field's text: rich text (ADF) or a plain string; anything else is no text. */
function acceptanceOf(fields: Obj, id: string | undefined): string {
  if (id === undefined) return "";
  const value = fields[id];
  return typeof value === "string" ? value : adfToText(value);
}

const unreachable = (reason: string): TicketOutcome => ({ state: "unreachable", reason });

/** Reads one issue from Jira Cloud's REST API, with the account's scoped token. */
export function createJiraReader(opts: JiraReaderOptions): TicketReader {
  const doFetch = opts.fetch ?? fetch;
  const auth = Buffer.from(`${opts.credentials.email}:${opts.credentials.token}`).toString(
    "base64",
  );
  return {
    async read(key: string): Promise<TicketOutcome> {
      const address = `${opts.apiBase ?? API_BASE}/ex/jira/${encodeURIComponent(opts.credentials.cloudId)}/rest/api/3/issue/${encodeURIComponent(key)}?fields=${opts.acceptanceField === undefined ? FIELDS : `${FIELDS},${encodeURIComponent(opts.acceptanceField)}`}`;
      let res: Response;
      try {
        res = await doFetch(address, {
          headers: { Authorization: `Basic ${auth}`, Accept: "application/json" },
          redirect: "manual",
          signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
        });
      } catch (e) {
        return unreachable((e as Error).name === "TimeoutError" ? "timed out" : "network error");
      }
      if (res.status === 401) return { state: "rejected" };
      if (res.status === 404) return { state: "not-found" };
      if (res.status !== 200) return unreachable(`HTTP ${res.status}`);
      let body: unknown;
      try {
        body = await res.json();
      } catch (e) {
        return unreachable((e as Error).name === "TimeoutError" ? "timed out" : "unexpected reply");
      }
      if (!isObj(body)) return unreachable("unexpected reply");
      const fields = isObj(body.fields) ? body.fields : {};
      const labels = Array.isArray(fields.labels)
        ? fields.labels.filter((l): l is string => typeof l === "string")
        : [];
      const record = buildTicketRecord(
        {
          key,
          url: opts.url(key),
          summary: text(fields.summary),
          issueType: nameOf(fields.issuetype),
          status: nameOf(fields.status),
          labels,
          descriptionText: adfToText(fields.description),
          acceptanceText: acceptanceOf(fields, opts.acceptanceField),
        },
        { now: (opts.now ?? (() => new Date()))(), version: opts.version },
      );
      return { state: "read", record };
    },
  };
}
