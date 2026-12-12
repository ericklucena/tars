import { renderMermaid } from "../../diagram/render/mermaid.ts";
import { cell, fence } from "../../markdown.ts";
import type { DocumentFile } from "../draft.ts";
import type { DocItem, Explanation } from "../types.ts";
import { itemLine } from "./words.ts";

export const NO_DEPENDENCIES = "No dependencies outside the code explained.";
export const NO_GOTCHAS = "None found in the code read.";

function list(items: DocItem[], none: string): string[] {
  return items.length === 0 ? [none, ""] : [...items.map(itemLine), ""];
}

function explanation(file: DocumentFile, d: Explanation): string[] {
  return [
    `# ${d.title}`,
    "",
    "| | |",
    "|---|---|",
    `| Subject | ${cell(file.subject)} |`,
    `| Created | ${file.createdAt} · TARS ${file.tool.version} · schema ${file.schemaVersion} |`,
    "",
    "## Purpose",
    "",
    d.purpose,
    "",
    "## Entry points",
    "",
    ...d.entryPoints.map(itemLine),
    "",
    "## Flow",
    "",
    d.flow.text,
    "",
    fence(renderMermaid(d.flow.diagram).trimEnd(), "", "mermaid"),
    "",
    "## Dependencies",
    "",
    ...list(d.dependencies, NO_DEPENDENCIES),
    "## Gotchas",
    "",
    ...list(d.gotchas, NO_GOTCHAS),
  ];
}

/** The saved explanation as a Markdown file: the five sections of E1, no humor. */
export function renderExplanationMarkdown(file: DocumentFile): string {
  const out = explanation(file, file.document);
  if (file.warnings.length > 0)
    out.push("## Warnings", "", ...file.warnings.map((w) => `- ${w}`), "");
  return `${out.join("\n").trimEnd()}\n`;
}
