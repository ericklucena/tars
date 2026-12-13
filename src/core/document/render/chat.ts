import { CHAT_WARNINGS } from "../../diagram/render/chat.ts";
import { code } from "../../markdown.ts";
import { plural } from "../../review/render/words.ts";
import type { DocumentFile } from "../draft.ts";
import type { Brainstorm, Explanation, Onboarding } from "../types.ts";
import { NO_DECISIONS, NO_OPEN } from "./markdown.ts";
import {
  brainstormCounts,
  explanationCounts,
  firstParagraph,
  itemPlace,
  onboardingCounts,
} from "./words.ts";

/** Gotchas named in chat; the rest are counted. */
export const CHAT_GOTCHAS = 5;
/** Places to start named in chat; the rest are counted. */
export const CHAT_START = 5;
/** Next steps named in the short chat form of a brainstorm; the rest are counted. */
export const CHAT_NEXT = 3;
/** Open questions named in the short chat form of a brainstorm. */
export const CHAT_OPEN = 5;
/** The most characters of the goal shown in chat. */
export const CHAT_GOAL_CHARS = 300;
/** The chat block limit (N9). */
export const CHAT_LINES = 24;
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
  out.push(...warningLines(warnings), `${label}: ${code(saved)}`);
  return `${out.join("\n")}\n`;
}

/** The first 3 warnings and a count of the rest. */
function warningLines(warnings: string[]): string[] {
  const out = warnings.slice(0, CHAT_WARNINGS).map((w) => `Warning: ${w}`);
  if (warnings.length > CHAT_WARNINGS) {
    out.push(`… ${plural(warnings.length - CHAT_WARNINGS, "more warning")} in the file`);
  }
  return out;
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

/** `- name: text` lines, or the fixed sentence when the list is empty. */
const bullets = (items: Brainstorm["decisions"], none: string): string[] =>
  items.length === 0 ? [none] : items.map((i) => `- ${i.name}: ${i.text}`);

/** The whole summary as a chat block, with no pointer to a file. */
function brainstormFull(file: DocumentFile): string[] {
  const d = file.document as Brainstorm;
  const out = [
    `**Brainstorm:** ${d.title}`,
    `**Goal:** ${firstParagraph(d.goal, CHAT_GOAL_CHARS)}`,
    "**Decided:**",
    ...bullets(d.decisions, NO_DECISIONS),
  ];
  if (d.rejected.length > 0) out.push("**Set aside:**", ...bullets(d.rejected, ""));
  out.push("**Open:**", ...bullets(d.openQuestions, NO_OPEN));
  if (d.risks.length > 0) out.push("**Risks:**", ...bullets(d.risks, ""));
  out.push("**Next:**", ...d.nextSteps.map((n, i) => `${i + 1}. ${n.name}: ${n.text}`));
  out.push(...warningLines(file.warnings));
  return out;
}

/** True when the whole summary fits in one chat block (N9), so nothing needs saving. */
export function fitsInChat(file: DocumentFile): boolean {
  return brainstormFull(file).length <= CHAT_LINES;
}

/**
 * The brainstorm's chat block, at most 24 lines (N9), no humor. With `saved` null it is the whole
 * summary; otherwise a short form that points to the saved Markdown file.
 */
export function renderBrainstormChat(file: DocumentFile, saved: string | null): string {
  if (saved === null) return `${brainstormFull(file).join("\n")}\n`;
  const d = file.document as Brainstorm;
  const out = [
    `**Brainstorm saved:** ${d.title}`,
    `${brainstormCounts(d)} · topic: ${file.subject}`,
    "",
    firstParagraph(d.goal, CHAT_GOAL_CHARS),
    "",
  ];
  if (d.openQuestions.length > 0) {
    out.push("Open:", ...d.openQuestions.slice(0, CHAT_OPEN).map((q) => `- ${q.name}`));
    if (d.openQuestions.length > CHAT_OPEN) {
      out.push(`… ${d.openQuestions.length - CHAT_OPEN} more in the file`);
    }
  }
  out.push("Next:", ...d.nextSteps.slice(0, CHAT_NEXT).map((n, i) => `${i + 1}. ${n.name}`));
  if (d.nextSteps.length > CHAT_NEXT)
    out.push(`… ${d.nextSteps.length - CHAT_NEXT} more in the file`);
  return finish(out, file.warnings, "Brainstorm", saved);
}
