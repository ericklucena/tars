import { CHAT_WARNINGS } from "../../diagram/render/chat.ts";
import { code } from "../../markdown.ts";
import { plural } from "../../review/render/words.ts";
import type { DocumentFile } from "../draft.ts";
import type { Explanation, Onboarding } from "../types.ts";
import { explanationCounts, firstParagraph, itemPlace, onboardingCounts } from "./words.ts";

/** Gotchas named in chat; the rest are counted. */
export const CHAT_GOTCHAS = 5;
/** Places to start named in chat; the rest are counted. */
export const CHAT_START = 5;
/** The most characters of the purpose shown in chat. */
export const CHAT_PURPOSE_CHARS = 400;

/**
 * The chat block: at most 24 lines (N9), no humor, no diagram (the file has it). `saved` is the
 * project-relative path of the saved Markdown file.
 */
export function renderExplanationChat(file: DocumentFile, saved: string): string {
  const d = file.document as Explanation;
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
  return finish(out, file.warnings, "Explanation", saved);
}

/** The warning lines and the pointer to the saved file that close a chat block. */
function finish(out: string[], warnings: string[], label: string, saved: string): string {
  for (const w of warnings.slice(0, CHAT_WARNINGS)) out.push(`Warning: ${w}`);
  if (warnings.length > CHAT_WARNINGS) {
    out.push(`… ${plural(warnings.length - CHAT_WARNINGS, "more warning")} in the file`);
  }
  out.push(`${label}: ${code(saved)}`);
  return `${out.join("\n")}\n`;
}

/** The guide's chat block: at most 24 lines (N9), no humor, no diagram. */
export function renderOnboardingChat(file: DocumentFile, saved: string): string {
  const d = file.document as Onboarding;
  const out: string[] = [
    `**Onboarding guide saved:** ${d.title}`,
    onboardingCounts(d),
    "",
    firstParagraph(d.whatItDoes, CHAT_PURPOSE_CHARS),
    "",
    "Start with:",
    ...d.whereToStart.slice(0, CHAT_START).map((p) => `- ${p.name}${itemPlace(p)}`),
  ];
  if (d.whereToStart.length > CHAT_START) {
    out.push(`… ${d.whereToStart.length - CHAT_START} more in the file`);
  }
  out.push("");
  return finish(out, file.warnings, "Guide", saved);
}
