import { SEVERITIES } from "../../guidelines/rules.ts";
import { code } from "../../markdown.ts";
import type { Counts, Review } from "../types.ts";
import {
  alignmentChatText,
  countsText,
  locationText,
  notReviewedText,
  plural,
  statsText,
  targetText,
  verdict,
} from "./words.ts";

/** Findings listed in chat; the rest are counted. */
export const CHAT_FINDINGS = 10;
/** Warnings listed in chat; the rest are counted. */
export const CHAT_WARNINGS = 3;

/**
 * The chat block: one screen (N9, at most 24 lines), no humor. `fullReview` is the
 * project-relative path of the saved file it points at; `htmlUrl`, when the HTML file was
 * written, is its `file://` URL, listed last as an autolink.
 */
export function renderChat(review: Review, fullReview: string, htmlUrl?: string): string {
  const { summary, findings, verification, coverage, ticketAlignment, warnings } = review;
  const out: string[] = [
    `**${verdict(summary.counts)}** ${summary.headline}`,
    `${review.level} review of ${targetText(review.target)} · ${statsText(review.target)} · ${countsText(summary.counts)}`,
  ];

  if (findings.length > 0) {
    out.push("");
    for (const f of findings.slice(0, CHAT_FINDINGS)) {
      out.push(`- **${f.severity}** ${f.id} ${locationText(f.location)} ${f.title}`);
    }
    const rest = findings.slice(CHAT_FINDINGS);
    if (rest.length > 0) {
      const counts = Object.fromEntries(SEVERITIES.map((s) => [s, 0])) as Counts;
      for (const f of rest) counts[f.severity]++;
      out.push(`- … ${rest.length} more (${countsText(counts)}) in the full review`);
    }
  }

  const footer: string[] = [];
  if (coverage.notReviewed.length > 0) {
    footer.push(`Not reviewed: ${notReviewedText(coverage.notReviewed)}.`);
  }
  if (verification.ran && verification.dropped > 0) {
    footer.push(`Verification dropped ${plural(verification.dropped, "finding")}.`);
  }
  if (ticketAlignment.status === "skipped") {
    const reason = ticketAlignment.reason;
    // The ticket script's messages end with a full stop already.
    footer.push(`Ticket alignment skipped: ${reason}${/[.!?]$/.test(reason) ? "" : "."}`);
  } else if (ticketAlignment.status === "checked") {
    footer.push(alignmentChatText(ticketAlignment));
  }
  for (const w of warnings.slice(0, CHAT_WARNINGS)) footer.push(`Warning: ${w}`);
  if (warnings.length > CHAT_WARNINGS) {
    footer.push(`… ${warnings.length - CHAT_WARNINGS} more warnings in the full review`);
  }
  footer.push(`Full review: ${code(fullReview)}`);
  if (htmlUrl !== undefined) footer.push(`Open in a browser: <${htmlUrl}>`);

  out.push("", ...footer);
  return `${out.join("\n")}\n`;
}
