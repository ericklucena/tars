import { SEVERITIES } from "../guidelines/rules.ts";
import type { Resolved, Source } from "../guidelines/types.ts";
import type { Target } from "../target/resolve.ts";
import {
  type AlignedTicket,
  type Counts,
  type DraftMismatch,
  type Finding,
  type Level,
  MISMATCH_KINDS,
  type NotReviewed,
  REVIEW_SCHEMA_VERSION,
  type Review,
  type SourceRecord,
  type TicketAlignment,
} from "./types.ts";

/** What the model writes: a finding has no id, and the script derives the rest of the review. */
export type DraftFinding = Omit<Finding, "id">;

/** The `standard` or `deep` ticket check as the model writes it. */
export type DraftAlignment =
  | { status: "skipped"; reason: string }
  | { status: "checked"; compared: string[]; mismatches: DraftMismatch[] };

export interface Draft {
  level: Level;
  headline: string;
  findings: DraftFinding[];
  dropped: number;
  notReviewed?: NotReviewed[];
  ticketAlignment?: DraftAlignment;
}

export interface ReviewContext {
  stacks: string[];
  layers: Resolved["layers"];
  warnings: string[];
}

const byCodePoint = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const byNotReviewedPath = (a: NotReviewed, b: NotReviewed): number => byCodePoint(a.path, b.path);

/**
 * Severity first, then file, then first line (a finding about a whole file comes first), then
 * title. Findings equal on all four keep the order the model gave them.
 */
export function sortFindings(findings: DraftFinding[]): DraftFinding[] {
  return findings
    .map((finding, index) => ({ finding, index }))
    .sort((a, b) => {
      const x = a.finding;
      const y = b.finding;
      return (
        SEVERITIES.indexOf(x.severity) - SEVERITIES.indexOf(y.severity) ||
        byCodePoint(x.location.file, y.location.file) ||
        (x.location.startLine ?? 0) - (y.location.startLine ?? 0) ||
        byCodePoint(x.title, y.title) ||
        a.index - b.index
      );
    })
    .map((e) => e.finding);
}

const two = (n: number): string => String(n).padStart(2, "0");

/** Local time to the second with its offset, `2026-12-10T14:30:05+01:00`. Never `Z`. */
export function localIso(now: Date): string {
  const date = `${String(now.getFullYear()).padStart(4, "0")}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const time = `${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
  const minutes = -now.getTimezoneOffset();
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  return `${date}T${time}${sign}${two(Math.floor(abs / 60))}:${two(abs % 60)}`;
}

export function sourceRecord(s: Source): SourceRecord {
  const out: SourceRecord = { layer: s.layer, id: s.id };
  if (s.kind) out.kind = s.kind;
  if (s.profile) out.profile = s.profile;
  if (s.paths) out.paths = s.paths;
  return out;
}

export const TICKET_SKIPPED_REASON = "the review did not record a ticket check";

/**
 * The review's ticket check. At `quick` it was not run, and a `standard` draft without one has
 * none recorded; a `deep` draft without one is skipped; a `checked` one takes the ticket from
 * the record, never from the model, and its mismatches are numbered `unmet`, then `partial`,
 * then `beyond`, each in draft order.
 */
function alignment(draft: Draft, ticket: AlignedTicket | undefined): TicketAlignment {
  if (draft.level === "quick") return { status: "not-run" };
  const given = draft.ticketAlignment;
  if (given === undefined && draft.level === "standard") return { status: "not-run" };
  if (given === undefined) return { status: "skipped", reason: TICKET_SKIPPED_REASON };
  if (given.status === "skipped") return { status: "skipped", reason: given.reason };
  if (ticket === undefined) throw new Error("a checked ticketAlignment needs the ticket record");
  const mismatches = MISMATCH_KINDS.flatMap((kind) =>
    given.mismatches.filter((m) => m.kind === kind),
  ).map((m, i) => ({ id: `M${i + 1}`, ...m }));
  return { status: "checked", ticket, compared: given.compared, mismatches };
}

/** Builds the review from the model's draft and everything the script knows. */
export function buildReview(opts: {
  draft: Draft;
  target: Target;
  /** What the scope left out; the draft's own entries are added to it. */
  scope: NotReviewed[];
  context: ReviewContext;
  version: string;
  now: Date;
  /** The ticket record's key, link and summary; needed by a `checked` draft. */
  ticket?: AlignedTicket;
}): Review {
  const { draft, target, context } = opts;
  const findings: Finding[] = sortFindings(draft.findings).map((f, i) => ({
    id: `F${i + 1}`,
    ...f,
  }));
  const counts: Counts = { blocker: 0, major: 0, minor: 0, nit: 0 };
  for (const f of findings) counts[f.severity]++;
  const { root: _root, commits: _commits, warnings: targetWarnings, ...kept } = target;
  return {
    schemaVersion: REVIEW_SCHEMA_VERSION,
    tool: { name: "tars", version: opts.version },
    createdAt: localIso(opts.now),
    level: draft.level,
    target: kept,
    context: {
      stacks: context.stacks,
      sources: context.layers.flatMap((l) => l.sources.map(sourceRecord)),
    },
    summary: { headline: draft.headline, counts },
    findings,
    verification: { ran: draft.level !== "quick", dropped: draft.dropped },
    coverage: {
      notReviewed: [...opts.scope, ...(draft.notReviewed ?? [])].sort(byNotReviewedPath),
    },
    ticketAlignment: alignment(draft, opts.ticket),
    warnings: [...targetWarnings, ...context.warnings],
  };
}
