import { code, fence } from "../../markdown.ts";
import { plural } from "../../review/render/words.ts";
import type { DiagramFile } from "../draft.ts";
import { renderMermaid } from "./mermaid.ts";
import { kindText } from "./words.ts";

/** Warnings listed in chat; the rest are counted. */
export const CHAT_WARNINGS = 3;
/** The most lines of Mermaid shown in chat; with more, only the file shows the diagram. */
export const CHAT_MERMAID_LINES = 12;

/**
 * The chat block: at most 24 lines (N9), no humor. A small diagram is shown as a `mermaid` block,
 * which an IDE chat draws and a terminal shows as source. `saved` is the project-relative path of
 * the saved Markdown file.
 */
export function renderDiagramChat(file: DiagramFile, saved: string): string {
  const { diagram, warnings } = file;
  const source = renderMermaid(diagram).trimEnd();
  const lines = source.split("\n").length;
  const out: string[] = [
    `**Diagram saved:** ${diagram.title}`,
    `${kindText(diagram)} · subject: ${file.subject}`,
    "",
    lines <= CHAT_MERMAID_LINES
      ? fence(source, "", "mermaid")
      : `Too large for chat (${plural(lines, "line")} of Mermaid); the file shows it.`,
    "",
  ];
  for (const w of warnings.slice(0, CHAT_WARNINGS)) out.push(`Warning: ${w}`);
  if (warnings.length > CHAT_WARNINGS) {
    out.push(`… ${plural(warnings.length - CHAT_WARNINGS, "more warning")} in the file`);
  }
  out.push(`Diagram: ${code(saved)}`);
  return `${out.join("\n")}\n`;
}
