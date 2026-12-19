import { cell, code, escapeText, fence, fenceLang } from "../../markdown.ts";
import type { Finding, Review } from "../types.ts";
import { notReviewedSection, sourcesSection } from "./sections.ts";
import {
  alignmentRowText,
  type CheckedAlignment,
  COMPARED_TITLE_ONLY,
  comparedTitleOnly,
  countsText,
  locationText,
  mismatchMeta,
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

/** A link target that cannot end the link early: spaces, angle brackets and parentheses encoded. */
const linkTarget = (url: string): string =>
  url.replace(
    /[\s<>()]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`,
  );

/** The ticket alignment section of a checked review; ticket text is escaped, it is not Markdown. */
function alignmentSection(a: CheckedAlignment): string[] {
  const { key, url, summary } = a.ticket;
  const name =
    url === null ? `**${escapeText(key)}**` : `**[${escapeText(key)}](${linkTarget(url)})**`;
  const out = [
    "## Ticket alignment",
    "",
    `${name} ${escapeText(summary)}`.trimEnd(),
    "",
    ...(comparedTitleOnly(a)
      ? [COMPARED_TITLE_ONLY, ""]
      : ["Compared with:", "", ...a.compared.map((c) => `- ${escapeText(c)}`), ""]),
  ];
  if (a.mismatches.length === 0) return [...out, "No mismatches found.", ""];
  for (const m of a.mismatches) {
    out.push(`### ${m.id} · ${m.kind} · ${m.title}`, "");
    const meta = mismatchMeta({
      ...m,
      criterion: m.criterion === undefined ? undefined : escapeText(m.criterion),
    });
    if (meta.length > 0) out.push(meta.join(" · "), "");
    out.push(m.detail, "");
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
    out.push(`| Ticket alignment | ${cell(`skipped: ${ticketAlignment.reason}`)} |`);
  } else if (ticketAlignment.status === "checked") {
    out.push(`| Ticket alignment | ${cell(escapeText(alignmentRowText(ticketAlignment)))} |`);
  }
  out.push(
    `| Created | ${review.createdAt} · TARS ${review.tool.version} · schema ${review.schemaVersion} |`,
    "",
  );

  if (findings.length > 0) {
    out.push("## Findings", "");
    for (const f of findings) out.push(...finding(f));
  }

  if (ticketAlignment.status === "checked") out.push(...alignmentSection(ticketAlignment));

  if (coverage.notReviewed.length > 0) {
    out.push(...notReviewedSection(coverage.notReviewed, "Not reviewed"));
  }

  if (warnings.length > 0) {
    out.push("## Warnings", "", ...warnings.map((w) => `- ${w}`), "");
  }

  out.push(...sourcesSection(context));
  return `${out.join("\n")}\n`;
}
