import { renderMermaid } from "../../diagram/render/mermaid.ts";
import { sourcesOf } from "../../diagram/sources.ts";
import type { Diagram } from "../../diagram/types.ts";
import { cell, escapeText, fence } from "../../markdown.ts";
import type { DocumentFile } from "../draft.ts";
import type { Brainstorm, DocItem, Explanation, Onboarding } from "../types.ts";
import { commandLine, itemLine, itemPlace } from "./words.ts";

export const NO_DEPENDENCIES = "No dependencies outside the code explained.";
export const NO_GOTCHAS = "None found in the code read.";
export const NO_RUN_COMMAND = "No run command found in the files read.";
export const NO_TEST_COMMAND = "No test command found in the files read.";
export const NO_DECISIONS = "No decisions yet.";
export const NO_REJECTED = "Nothing was set aside.";
export const NO_OPEN = "No open questions.";
export const NO_RISKS = "No risks found in the code read.";
export const NO_CONVENTIONS = "None found in the guideline files or the code read.";

function list(items: DocItem[], none: string): string[] {
  return items.length === 0 ? [none, ""] : [...items.map(itemLine), ""];
}

const mermaid = (d: Diagram): string => fence(renderMermaid(d).trimEnd(), "", "mermaid");

function head(file: DocumentFile, title: string, label: string): string[] {
  return [
    `# ${title}`,
    "",
    "| | |",
    "|---|---|",
    `| ${label} | ${cell(file.subject)} |`,
    `| Created | ${file.createdAt} · TARS ${file.tool.version} · schema ${file.schemaVersion} |`,
    "",
  ];
}

function explanation(file: DocumentFile, d: Explanation): string[] {
  return [
    ...head(file, d.title, "Subject"),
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
    mermaid(d.flow.diagram),
    "",
    "## Dependencies",
    "",
    ...list(d.dependencies, NO_DEPENDENCIES),
    "## Gotchas",
    "",
    ...list(d.gotchas, NO_GOTCHAS),
  ];
}

function onboarding(file: DocumentFile, d: Onboarding): string[] {
  const { howToRun: run, howToTest: test } = d;
  const out = [...head(file, d.title, "Project"), "## What it does", "", d.whatItDoes, ""];
  out.push("## How to run", "");
  if (run.text) out.push(run.text, "");
  if (run.requirements.length > 0)
    out.push("Requirements:", "", ...run.requirements.map(itemLine), "");
  if (run.commands.length > 0) out.push("Commands:", "", ...run.commands.map(commandLine), "");
  else out.push(NO_RUN_COMMAND, "");
  out.push("## How to test", "");
  if (test.text) out.push(test.text, "");
  out.push(
    ...(test.commands.length > 0 ? [...test.commands.map(commandLine), ""] : [NO_TEST_COMMAND, ""]),
  );
  out.push("## Architecture", "", d.architecture.text, "", mermaid(d.architecture.diagram), "");
  const parts = sourcesOf(d.architecture.diagram);
  if (parts.length > 0) {
    out.push(
      "Where the parts are:",
      "",
      ...parts.map((p) => `- **${escapeText(p.label)}**${itemPlace(p)}`),
      "",
    );
  }
  out.push("## Conventions", "", ...list(d.conventions, NO_CONVENTIONS));
  out.push(
    "## Where to start",
    "",
    ...d.whereToStart.map((item, i) => `${i + 1}. ${itemLine(item).slice(2)}`),
    "",
  );
  return out;
}

function brainstorm(file: DocumentFile, d: Brainstorm): string[] {
  return [
    ...head(file, d.title, "Topic"),
    "## Goal",
    "",
    d.goal,
    "",
    "## Decisions",
    "",
    ...list(d.decisions, NO_DECISIONS),
    "## Rejected",
    "",
    ...list(d.rejected, NO_REJECTED),
    "## Open questions",
    "",
    ...list(d.openQuestions, NO_OPEN),
    "## Risks",
    "",
    ...list(d.risks, NO_RISKS),
    "## Next steps",
    "",
    ...d.nextSteps.map((item, i) => `${i + 1}. ${itemLine(item).slice(2)}`),
    "",
  ];
}

function withWarnings(file: DocumentFile, out: string[]): string {
  if (file.warnings.length > 0)
    out.push("## Warnings", "", ...file.warnings.map((w) => `- ${w}`), "");
  return `${out.join("\n").trimEnd()}\n`;
}

/** The saved explanation as a Markdown file: the five sections of E1, no humor. */
export function renderExplanationMarkdown(file: DocumentFile): string {
  return withWarnings(file, explanation(file, file.document as Explanation));
}

/** The saved guide as a Markdown file: the six sections of O1, no humor. */
export function renderOnboardingMarkdown(file: DocumentFile): string {
  return withWarnings(file, onboarding(file, file.document as Onboarding));
}

/** The saved brainstorm as a Markdown file: the six sections of B1, no humor. */
export function renderBrainstormMarkdown(file: DocumentFile): string {
  return withWarnings(file, brainstorm(file, file.document as Brainstorm));
}
