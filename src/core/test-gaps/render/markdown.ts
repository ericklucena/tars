import { cell, code, fence, fenceLang } from "../../markdown.ts";
import { notReviewedSection, sourcesSection } from "../../review/render/sections.ts";
import { statsText, targetRowText } from "../../review/render/words.ts";
import type { Gap, TestGaps } from "../types.ts";
import { countsText, gapLocationText, leadText } from "./words.ts";

function gapSection(g: Gap): string[] {
  const where = g.changed ? "changed" : "not changed by this target";
  const out = [
    `### ${g.id} · ${g.risk} · ${g.title}`,
    "",
    `${gapLocationText(g)} · ${where}`,
    "",
    g.detail,
    "",
    "**Code:**",
    "",
    fence(g.evidence, "", fenceLang(g.location.file)),
    "",
  ];
  if (g.existing.length === 0) {
    out.push("**Existing tests:** none found that reach this code.", "");
  } else {
    out.push(
      "**Existing tests:**",
      "",
      ...g.existing.map((e) => `- ${code(e.file)}: ${e.note}`),
      "",
    );
  }
  out.push("**Suggested tests:**", "");
  g.tests.forEach((t, i) => {
    out.push(
      `#### ${i + 1}. ${code(t.name)}`,
      "",
      `${t.kind} · in ${code(t.file)}`,
      "",
      t.checks,
      "",
    );
    if (t.code !== undefined) out.push(fence(t.code, "", fenceLang(t.file)), "");
  });
  return out;
}

/** The report as a Markdown file: only the sections that apply, no humor. */
export function renderTestGapsMarkdown(report: TestGaps): string {
  const { target, summary, gaps, coverage, warnings } = report;
  const title = target.kind === "worktree" ? "the working tree" : code(target.label);
  const out: string[] = [
    `# Test gaps in ${title}`,
    "",
    `**${leadText(summary.counts)}** ${summary.headline}`,
    "",
    "| | |",
    "|---|---|",
    `| Target | ${cell(targetRowText(target))} |`,
    `| Changes | ${statsText(target)} |`,
    `| Gaps | ${countsText(summary.counts)} |`,
    `| Created | ${report.createdAt} · TARS ${report.tool.version} · schema ${report.schemaVersion} |`,
    "",
  ];
  if (gaps.length > 0) {
    out.push("## Gaps", "");
    for (const g of gaps) out.push(...gapSection(g));
  }
  if (coverage.notReviewed.length > 0) {
    out.push(...notReviewedSection(coverage.notReviewed, "Not examined"));
  }
  if (warnings.length > 0) out.push("## Warnings", "", ...warnings.map((w) => `- ${w}`), "");
  out.push(...sourcesSection(report.context));
  return `${out.join("\n")}\n`;
}
