import { CHAT_WARNINGS } from "../../diagram/render/chat.ts";
import { code } from "../../markdown.ts";
import { plural } from "../../review/render/words.ts";
import type { DocumentFile } from "../draft.ts";
import { explanationCounts, firstParagraph, itemPlace } from "./words.ts";

/** Gotchas named in chat; the rest are counted. */
export const CHAT_GOTCHAS = 5;
/** The most characters of the purpose shown in chat. */
export const CHAT_PURPOSE_CHARS = 400;

/**
 * The chat block: at most 24 lines (N9), no humor, no diagram (the file has it). `saved` is the
 * project-relative path of the saved Markdown file.
 */
export function renderExplanationChat(file: DocumentFile, saved: string): string {
  const d = file.document;
  const { warnings } = file;
  const out: string[] = [
    `**Explanation saved:** ${d.title}`,
    `${explanationCounts(d)} · subject: ${file.subject}`,
    "",
    firstParagraph(d.purpose, CHAT_PURPOSE_CHARS),
    "",
  ];
  if (d.gotchas.length > 0) {
    out.push("Gotchas:");
    for (const g of d.gotchas.slice(0, CHAT_GOTCHAS)) out.push(`- ${g.name}${itemPlace(g)}`);
    if (d.gotchas.length > CHAT_GOTCHAS) {
      out.push(`… ${d.gotchas.length - CHAT_GOTCHAS} more in the file`);
    }
    out.push("");
  }
  for (const w of warnings.slice(0, CHAT_WARNINGS)) out.push(`Warning: ${w}`);
  if (warnings.length > CHAT_WARNINGS) {
    out.push(`… ${plural(warnings.length - CHAT_WARNINGS, "more warning")} in the file`);
  }
  out.push(`Explanation: ${code(saved)}`);
  return `${out.join("\n")}\n`;
}
