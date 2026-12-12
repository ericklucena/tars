import { code } from "../../markdown.ts";
import { locationText, plural } from "../../review/render/words.ts";
import { type Gap, RISKS, type RiskCounts } from "../types.ts";

/** `high 2 · low 1`, risk order, zeros left out. */
export function countsText(counts: RiskCounts): string {
  const parts = RISKS.filter((r) => counts[r] > 0).map((r) => `${r} ${counts[r]}`);
  return parts.length > 0 ? parts.join(" · ") : "no gaps";
}

/** The bold lead of the chat block and the file, without its closing text. */
export function leadText(counts: RiskCounts): string {
  return RISKS.some((r) => counts[r] > 0)
    ? `Test gaps: ${countsText(counts)}.`
    : "No test gaps found.";
}

/** `path:42-44`, or `path` for a whole file, as a code span. */
export function gapLocationText(gap: Gap): string {
  const { file, startLine, endLine } = gap.location;
  if (startLine === undefined || endLine === undefined) return code(file);
  return locationText({ file, startLine, endLine, side: "new" });
}

export const testsText = (n: number): string => plural(n, "test");
