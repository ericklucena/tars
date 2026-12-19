import { SEVERITIES } from "../../guidelines/rules.ts";
import { code, escapeText } from "../../markdown.ts";
import type {
  Counts,
  Location,
  NotReviewed,
  Related,
  Review,
  ReviewTarget,
  TicketAlignment,
} from "../types.ts";

/** What the counts mean for the merge. The schema has no verdict, so it is derived here. */
export function verdict(counts: Counts): string {
  if (counts.blocker > 0) return "Do not merge.";
  if (counts.major > 0) return "Fix before merging.";
  if (SEVERITIES.some((s) => counts[s] > 0)) return "Nothing blocks merging.";
  return "No findings.";
}

/** `blocker 1 · minor 2`, severity order, zeros left out. */
export function countsText(counts: Counts): string {
  const parts = SEVERITIES.filter((s) => counts[s] > 0).map((s) => `${s} ${counts[s]}`);
  return parts.length > 0 ? parts.join(" · ") : "no findings";
}

export function targetText(t: ReviewTarget): string {
  const { base, head } = t.refs;
  if (t.kind === "worktree") return "the working tree";
  if (t.kind === "branch") {
    return base !== null
      ? `branch ${code(t.branch ?? t.label)} against ${code(base)}`
      : `branch ${code(t.label)}`;
  }
  return base !== null && head !== null
    ? `range ${code(`${base}..${head}`)}`
    : `commit ${code(head ?? t.label)}`;
}

export function statsText(t: ReviewTarget): string {
  const { files, additions, deletions } = t.stats;
  return `${files} ${files === 1 ? "file" : "files"}, +${additions} -${deletions}`;
}

/** `path:42`, `path:42-44`, or `path`; ` (old)` after it on the old side. */
export function locationText(l: Location): string {
  if (l.startLine === undefined || l.endLine === undefined) return code(l.file);
  const lines = l.startLine === l.endLine ? `${l.startLine}` : `${l.startLine}-${l.endLine}`;
  return `${code(`${l.file}:${lines}`)}${l.side === "old" ? " (old)" : ""}`;
}

/** `4 files (ignored 1, binary 1, too-large 1, not-reached 1)`, reasons in first-seen order. */
export function notReviewedText(list: NotReviewed[]): string {
  const counts = new Map<string, number>();
  for (const n of list) counts.set(n.reason, (counts.get(n.reason) ?? 0) + 1);
  const parts = [...counts].map(([reason, n]) => `${reason} ${n}`);
  return `${list.length} ${list.length === 1 ? "file" : "files"} (${parts.join(", ")})`;
}

/** A finding or warning count with its noun. */
export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n} ${n === 1 ? one : many}`;

const sha = (s: string): string => s.slice(0, 7);

/** The target, with `base..head` short hashes when the review has both. */
export function targetRowText(t: ReviewTarget): string {
  const text = targetText(t);
  return t.refs.headSha === null
    ? text
    : `${text} (${code(`${sha(t.refs.baseSha)}..${sha(t.refs.headSha)}`)})`;
}

/** A related place as plain text: `file`, `file:42` or `file:42-44`. */
export function relatedText(r: Related): string {
  if (r.startLine === undefined || r.endLine === undefined) return r.file;
  return `${r.file}:${r.startLine === r.endLine ? r.startLine : `${r.startLine}-${r.endLine}`}`;
}

export type CheckedAlignment = Extract<TicketAlignment, { status: "checked" }>;

/** The ticket stated nothing to compare with beyond its title, so `compared` is the title alone. */
export const comparedTitleOnly = (a: CheckedAlignment): boolean =>
  a.compared.length === 1 && a.compared[0] === a.ticket.summary;

/** The words before the list of what was compared, or in its place for a title only. */
export const COMPARED_TITLE_ONLY = "Compared with the ticket's title only.";

const criteria = (n: number): string => plural(n, "criterion", "criteria");
/** What the change was compared against, in a count: the title alone is not a criterion. */
const comparedWords = (a: CheckedAlignment): string =>
  comparedTitleOnly(a) ? "the ticket's title only" : criteria(a.compared.length);
const mismatchCount = (n: number): string =>
  n === 0 ? "no mismatches" : plural(n, "mismatch", "mismatches");

/** The chat footer line of a checked review. The key is escaped: it is ticket text. */
export function alignmentChatText(a: CheckedAlignment): string {
  const n = a.mismatches.length;
  const listed = n > 0 ? ", listed in the full review" : "";
  return `Ticket ${escapeText(a.ticket.key)}: ${mismatchCount(n)} against ${comparedWords(a)}${listed}.`;
}

/** What the summary table says of a checked review, as plain text. */
export function alignmentRowText(a: CheckedAlignment): string {
  return `checked against ${a.ticket.key}: ${mismatchCount(a.mismatches.length)}, ${comparedTitleOnly(a) ? "title only" : criteria(a.compared.length)}`;
}

/** A mismatch's criterion and place, plain text joined by a middle dot; empty when it has neither. */
export function mismatchMeta(m: CheckedAlignment["mismatches"][number]): string[] {
  const parts: string[] = [];
  if (m.criterion !== undefined) parts.push(`Criterion: "${m.criterion}"`);
  if (m.location !== undefined) parts.push(`Location: ${locationText(m.location)}`);
  return parts;
}

/** Layers in the order the Sources section and the chat line list them. */
export const SOURCE_LAYERS = ["project", "stack", "baseline"] as const;

/** A source id as shown: a bundled id loses its `tars:profiles/` prefix; the JSON keeps it whole. */
export const shortSourceId = (id: string): string => id.replace(/^tars:profiles\//, "");
