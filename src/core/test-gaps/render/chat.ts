import { code } from "../../markdown.ts";
import { notReviewedText, plural, statsText, targetText } from "../../review/render/words.ts";
import type { RiskCounts, TestGaps } from "../types.ts";
import { countsText, gapLocationText, leadText, testsText } from "./words.ts";

/** Gaps listed in chat; the rest are counted. */
export const CHAT_GAPS = 10;
/** Warnings listed in chat; the rest are counted. */
export const CHAT_WARNINGS = 3;

/**
 * The chat block: one screen (N9, at most 24 lines), no humor. `saved` is the project-relative
 * path of the saved Markdown file.
 */
export function renderTestGapsChat(report: TestGaps, saved: string): string {
  const { summary, gaps, coverage, warnings, target } = report;
  const out: string[] = [
    `**${leadText(summary.counts)}** ${summary.headline}`,
    `${targetText(target)} · ${statsText(target)}`,
  ];
  if (gaps.length > 0) {
    out.push("");
    for (const g of gaps.slice(0, CHAT_GAPS)) {
      const moved = g.changed ? "" : " (not changed)";
      out.push(
        `- **${g.risk}** ${g.id} ${gapLocationText(g)}${moved} ${g.title} · ${testsText(g.tests.length)}`,
      );
    }
    if (gaps.length > CHAT_GAPS) {
      const rest = { high: 0, medium: 0, low: 0 } as RiskCounts;
      for (const g of gaps.slice(CHAT_GAPS)) rest[g.risk]++;
      out.push(`- … ${gaps.length - CHAT_GAPS} more (${countsText(rest)}) in the full report`);
    }
  }
  out.push("");
  if (coverage.notReviewed.length > 0) {
    out.push(`Not examined: ${notReviewedText(coverage.notReviewed)}.`);
  }
  for (const w of warnings.slice(0, CHAT_WARNINGS)) out.push(`Warning: ${w}`);
  if (warnings.length > CHAT_WARNINGS) {
    out.push(`… ${plural(warnings.length - CHAT_WARNINGS, "more warning")} in the full report`);
  }
  out.push(`Full report: ${code(saved)}`);
  return `${out.join("\n")}\n`;
}
