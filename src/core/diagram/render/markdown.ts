import { cell, escapeText, fence } from "../../markdown.ts";
import { locationText } from "../../review/render/words.ts";
import type { DiagramFile } from "../draft.ts";
import { sourcesOf } from "../sources.ts";
import { renderMermaid } from "./mermaid.ts";
import { kindText } from "./words.ts";

/** The saved diagram as a Markdown file: only the sections that apply, no humor. */
export function renderDiagramMarkdown(file: DiagramFile): string {
  const { diagram } = file;
  const out: string[] = [`# ${diagram.title}`, ""];
  if (diagram.description !== undefined) out.push(diagram.description, "");
  out.push(
    "| | |",
    "|---|---|",
    `| Subject | ${cell(file.subject)} |`,
    `| Diagram | ${kindText(diagram)} |`,
    `| Created | ${file.createdAt} · TARS ${file.tool.version} · schema ${file.schemaVersion} |`,
    "",
    fence(renderMermaid(diagram).trimEnd(), "", "mermaid"),
    "",
  );
  const items = sourcesOf(diagram);
  if (items.length > 0) {
    out.push("## Where it is in the code", "");
    for (const { label, source } of items) {
      out.push(`- **${escapeText(label)}** · ${locationText({ ...source, side: "new" })}`);
    }
    out.push("");
  }
  if (file.warnings.length > 0)
    out.push("## Warnings", "", ...file.warnings.map((w) => `- ${w}`), "");
  return `${out.join("\n").trimEnd()}\n`;
}
