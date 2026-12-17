import { code, escapeText } from "../../markdown.ts";
import { plural, statsText, targetText } from "../../review/render/words.ts";
import type { MrDescription } from "../types.ts";

/** Warnings listed in chat; the rest are counted. */
export const CHAT_WARNINGS = 3;

/** The sections of the saved Markdown, as the chat block names them. */
function sections(mr: MrDescription): string[] {
  if (mr.form === "short") return ["Summary", "How it was tested", "Risk and rollback"];
  const d = mr.diagrams;
  const approach =
    d?.before !== undefined
      ? "Approach (before and after)"
      : d?.approach !== undefined
        ? "Approach (diagram)"
        : "Approach";
  const out = ["Summary", approach];
  if (mr.changes !== undefined) out.push(`Changes (${plural(mr.changes.length, "area")})`);
  out.push("Reviewer guide");
  if (mr.knownIssues !== undefined) out.push("Known issues");
  out.push("How it was tested", "Risk and rollback");
  if (mr.deployment !== undefined) {
    out.push(
      d?.deployment !== undefined
        ? "Migrations and deployment (diagram)"
        : "Migrations and deployment",
    );
  }
  if (mr.screenshots !== undefined) out.push("Screenshots");
  return out;
}

/**
 * The chat block: one screen (N9, at most 24 lines), no humor. `savedMd` is the project-relative
 * path of the saved Markdown file.
 */
export function renderMrChat(mr: MrDescription, savedMd: string): string {
  const key = mr.ticket === null ? "" : ` · ${escapeText(mr.ticket.key)}`;
  const out: string[] = [
    `**MR description drafted.** ${mr.title.type}${key} · risk ${mr.risk.level}`,
    `Title: ${code(mr.title.text)}`,
    `${targetText(mr.target)} · ${statsText(mr.target)}`,
    `${mr.form === "short" ? "Short" : "Full"} form: ${sections(mr).join(", ")}`,
  ];
  if (mr.testing.evidence.length === 0) out.push("No evidence of testing found.");
  if (mr.review !== null) {
    out.push(`Based on review: ${code(mr.review.file)}`);
    const { blocker, major } = mr.review.open;
    const open = [blocker > 0 ? `blocker ${blocker}` : "", major > 0 ? `major ${major}` : ""];
    if (blocker > 0 || major > 0) {
      out.push(
        `Open in that review: ${open.filter(Boolean).join(" · ")}. The description does not list them.`,
      );
    }
  }
  out.push(`Draft: ${code(savedMd)}`);

  if (mr.warnings.length > 0) {
    out.push("", "Warnings:", ...mr.warnings.slice(0, CHAT_WARNINGS));
    if (mr.warnings.length > CHAT_WARNINGS) {
      out.push(`… ${plural(mr.warnings.length - CHAT_WARNINGS, "more warning")} in the saved file`);
    }
  }
  return `${out.join("\n")}\n`;
}
