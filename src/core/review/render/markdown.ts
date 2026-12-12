import { cell, code, fence, fenceLang } from "../../markdown.ts";
import type { Finding, Review } from "../types.ts";
import { countsText, locationText, plural, statsText, targetText, verdict } from "./words.ts";

const sha = (s: string): string => s.slice(0, 7);

function targetRow(review: Review): string {
  const { refs } = review.target;
  const text = targetText(review.target);
  return refs.headSha === null
    ? text
    : `${text} (${code(`${sha(refs.baseSha)}..${sha(refs.headSha)}`)})`;
}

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
      const lines =
        r.startLine === undefined || r.endLine === undefined
          ? r.file
          : `${r.file}:${r.startLine === r.endLine ? r.startLine : `${r.startLine}-${r.endLine}`}`;
      out.push(`- ${code(lines)}`, "", fence(r.evidence, "  ", fenceLang(r.file)), "");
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
    `| Target | ${cell(targetRow(review))} |`,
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
    out.push("## Not reviewed", "", "| File | Reason | Detail |", "|---|---|---|");
    for (const n of coverage.notReviewed) {
      // An ignored file's detail is the glob that matched: Markdown would read `**` as bold.
      const detail =
        n.detail === undefined ? "" : n.reason === "ignored" ? code(n.detail) : n.detail;
      out.push(`| ${cell(code(n.path))} | ${n.reason} | ${cell(detail)} |`);
    }
    out.push("");
  }

  if (warnings.length > 0) {
    out.push("## Warnings", "", ...warnings.map((w) => `- ${w}`), "");
  }

  out.push(
    "## Sources",
    "",
    `Stacks: ${context.stacks.length > 0 ? context.stacks.join(", ") : "none"}`,
    "",
  );
  for (const layer of ["project", "stack", "baseline"] as const) {
    const sources = context.sources.filter((s) => s.layer === layer);
    if (sources.length === 0) continue;
    const items = sources.map((s) =>
      s.paths && s.paths.length > 0
        ? `${code(s.id)} (only ${s.paths.map(code).join(", ")})`
        : code(s.id),
    );
    out.push(`- ${layer}: ${items.join(", ")}`);
  }
  return `${out.join("\n")}\n`;
}
