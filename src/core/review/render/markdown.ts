import { cell, code, fence, fenceLang } from "../../markdown.ts";
import type { Finding, Review } from "../types.ts";
import { notReviewedSection, sourcesSection } from "./sections.ts";
import {
  countsText,
  locationText,
  plural,
  relatedText,
  statsText,
  targetRowText,
  verdict,
} from "./words.ts";

function finding(f: Finding): string[] {
  const area = f.reviewer ? `${f.area} (reviewer)` : f.area;
  const out = [
    `### ${f.id} · ${f.severity} · ${f.title}`,
    "",
    `${locationText(f.location)} · ${area} · confidence ${f.confidence} · rule ${code(f.rule)}`,
    "",
    f.detail,
    "",
  ];
  if (f.ruleText !== undefined) {
    out.push(...f.ruleText.split("\n").map((l) => `> ${l}`), "");
  }
  const lang = fenceLang(f.location.file);
  out.push(fence(f.evidence, "", lang), "");
  if (f.suggestion) {
    out.push(`**Suggestion:** ${f.suggestion.text}`, "");
    const { original, code: after } = f.suggestion;
    if (after !== undefined && original !== undefined) {
      out.push("Before:", "", fence(original, "", lang), "", "After:", "");
    }
    if (after !== undefined) out.push(fence(after, "", lang), "");
  }
  if (f.related && f.related.length > 0) {
    out.push("**Related:**", "");
    for (const r of f.related) {
      out.push(`- ${code(relatedText(r))}`, "", fence(r.evidence, "  ", fenceLang(r.file)), "");
    }
  }
  return out;
}

/** The review as a Markdown file: only the sections that apply, no humor. */
export function renderMarkdown(review: Review): string {
  const { summary, findings, verification, coverage, ticketAlignment, warnings, context } = review;
  const { target } = review;
  const title = target.kind === "worktree" ? "the working tree" : code(target.label);
  const out: string[] = [
    `# Review of ${title}`,
    "",
    `**${verdict(summary.counts)}** ${summary.headline}`,
    "",
    "| | |",
    "|---|---|",
    `| Target | ${cell(targetRowText(review.target))} |`,
    `| Changes | ${statsText(target)} |`,
    `| Level | ${review.level} |`,
    `| Findings | ${countsText(summary.counts)} |`,
    `| Verification | ${verification.ran ? `${plural(verification.dropped, "finding")} dropped` : "not run"} |`,
  ];
  if (ticketAlignment.status === "skipped") {
    out.push(
      `| Ticket alignment | ${cell(`skipped: ${ticketAlignment.reason ?? "no reason given"}`)} |`,
    );
  }
  out.push(
    `| Created | ${review.createdAt} · TARS ${review.tool.version} · schema ${review.schemaVersion} |`,
    "",
  );

  if (findings.length > 0) {
    out.push("## Findings", "");
    for (const f of findings) out.push(...finding(f));
  }

  if (coverage.notReviewed.length > 0) {
    out.push(...notReviewedSection(coverage.notReviewed, "Not reviewed"));
  }

  if (warnings.length > 0) {
    out.push("## Warnings", "", ...warnings.map((w) => `- ${w}`), "");
  }

  out.push(...sourcesSection(context));
  return `${out.join("\n")}\n`;
}
