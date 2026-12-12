import { blockMarkdown, codeBlock, escapeHtml, inlineMarkdown } from "../../html.ts";
import { fenceLang } from "../../markdown.ts";
import type { Finding, Review } from "../types.ts";
import {
  countsText,
  locationText,
  plural,
  relatedText,
  statsText,
  targetRowText,
  verdict,
} from "./words.ts";

/** Inline styles only: the page loads nothing and runs nothing (the CSP below enforces it). */
const CSS = `
:root { --fg: #1f2328; --bg: #fff; --muted: #59636e; --line: #d1d9e0; --code: #f6f8fa;
  --blocker: #cf222e; --major: #bc4c00; --minor: #9a6700; --nit: #59636e; }
@media (prefers-color-scheme: dark) {
  :root { --fg: #e6edf3; --bg: #0d1117; --muted: #9198a1; --line: #3d444d; --code: #161b22;
    --blocker: #ff7b72; --major: #ffa657; --minor: #e3b341; --nit: #9198a1; }
}
body { font: 16px/1.5 system-ui, sans-serif; color: var(--fg); background: var(--bg);
  max-width: 70ch; margin: 2rem auto; padding: 0 1rem; }
h1 { font-size: 1.6rem; } h2 { margin-top: 2rem; border-bottom: 1px solid var(--line); }
h3 { margin-bottom: 0.2rem; }
table { border-collapse: collapse; } th, td { text-align: left; padding: 0.2rem 0.8rem 0.2rem 0;
  vertical-align: top; border-bottom: 1px solid var(--line); }
code { background: var(--code); padding: 0 0.25em; border-radius: 3px; }
pre { background: var(--code); padding: 0.6rem; overflow-x: auto; border-radius: 4px; }
pre code { padding: 0; background: none; }
blockquote { margin-left: 0; padding-left: 1rem; border-left: 3px solid var(--line); color: var(--muted); }
.meta { color: var(--muted); margin-top: 0; }
.badge { font-weight: 600; text-transform: uppercase; font-size: 0.8em; }
.blocker .badge, .badge.blocker { color: var(--blocker); } .major .badge, .badge.major { color: var(--major); }
.minor .badge, .badge.minor { color: var(--minor); } .nit .badge, .badge.nit { color: var(--nit); }
.finding { border-left: 4px solid var(--line); padding-left: 1rem; margin: 1.5rem 0; }
.finding.blocker { border-color: var(--blocker); } .finding.major { border-color: var(--major); }
.finding.minor { border-color: var(--minor); } .finding.nit { border-color: var(--nit); }
@media print { body { margin: 0; max-width: none; } }
`;

const badge = (severity: string): string => `<span class="badge ${severity}">${severity}</span>`;
const row = (label: string, html: string): string => `<tr><th>${label}</th><td>${html}</td></tr>`;

function finding(f: Finding): string[] {
  const lang = fenceLang(f.location.file);
  const area = f.reviewer ? `${f.area} (reviewer)` : f.area;
  const out = [
    `<section id="${f.id}" class="finding ${f.severity}">`,
    `<h3>${badge(f.severity)} ${f.id} · ${inlineMarkdown(f.title)}</h3>`,
    `<p class="meta">${inlineMarkdown(locationText(f.location))} · ${escapeHtml(area)} · confidence ${f.confidence} · rule <code>${escapeHtml(f.rule)}</code></p>`,
    blockMarkdown(f.detail),
  ];
  if (f.ruleText !== undefined) out.push(`<blockquote>${blockMarkdown(f.ruleText)}</blockquote>`);
  out.push(codeBlock(f.evidence, lang));
  if (f.suggestion) {
    const { text, original, code: after } = f.suggestion;
    out.push(`<p><strong>Suggestion:</strong> ${inlineMarkdown(text)}</p>`);
    if (after !== undefined && original !== undefined) {
      out.push("<p>Before:</p>", codeBlock(original, lang), "<p>After:</p>");
    }
    if (after !== undefined) out.push(codeBlock(after, lang));
  }
  if (f.related && f.related.length > 0) {
    out.push("<p><strong>Related:</strong></p>", "<ul>");
    for (const r of f.related) {
      out.push(
        `<li><code>${escapeHtml(relatedText(r))}</code>`,
        codeBlock(r.evidence, fenceLang(r.file)),
        "</li>",
      );
    }
    out.push("</ul>");
  }
  out.push("</section>");
  return out;
}

/** The review as one self-contained HTML page: the Markdown file's sections, no script, no links out. */
export function renderHtml(review: Review): string {
  const { summary, findings, verification, coverage, ticketAlignment, warnings, context } = review;
  const { target } = review;
  const title = target.kind === "worktree" ? "the working tree" : target.label;
  const heading =
    target.kind === "worktree" ? "the working tree" : `<code>${escapeHtml(target.label)}</code>`;
  const out: string[] = [
    "<!DOCTYPE html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`,
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>Review of ${escapeHtml(title)} · TARS</title>`,
    `<style>${CSS}</style>`,
    "</head>",
    "<body>",
    `<h1>Review of ${heading}</h1>`,
    `<p class="verdict"><strong>${verdict(summary.counts)}</strong> ${inlineMarkdown(summary.headline)}</p>`,
    "<table>",
    row("Target", inlineMarkdown(targetRowText(target))),
    row("Changes", escapeHtml(statsText(target))),
    row("Level", review.level),
    row("Findings", escapeHtml(countsText(summary.counts))),
    row(
      "Verification",
      verification.ran ? `${plural(verification.dropped, "finding")} dropped` : "not run",
    ),
  ];
  if (ticketAlignment.status === "skipped") {
    out.push(
      row(
        "Ticket alignment",
        escapeHtml(`skipped: ${ticketAlignment.reason ?? "no reason given"}`),
      ),
    );
  }
  out.push(
    row(
      "Created",
      escapeHtml(
        `${review.createdAt} · TARS ${review.tool.version} · schema ${review.schemaVersion}`,
      ),
    ),
    "</table>",
  );

  if (findings.length > 0) {
    out.push("<h2>Findings</h2>", "<ul>");
    for (const f of findings) {
      out.push(
        `<li>${badge(f.severity)} <a href="#${f.id}">${f.id}</a> ${inlineMarkdown(locationText(f.location))} ${inlineMarkdown(f.title)}</li>`,
      );
    }
    out.push("</ul>");
    for (const f of findings) out.push(...finding(f));
  }

  if (coverage.notReviewed.length > 0) {
    out.push(
      "<h2>Not reviewed</h2>",
      "<table>",
      "<tr><th>File</th><th>Reason</th><th>Detail</th></tr>",
    );
    for (const n of coverage.notReviewed) {
      const detail =
        n.detail === undefined
          ? ""
          : n.reason === "ignored"
            ? `<code>${escapeHtml(n.detail)}</code>`
            : escapeHtml(n.detail);
      out.push(
        `<tr><td><code>${escapeHtml(n.path)}</code></td><td>${n.reason}</td><td>${detail}</td></tr>`,
      );
    }
    out.push("</table>");
  }

  if (warnings.length > 0) {
    out.push(
      "<h2>Warnings</h2>",
      "<ul>",
      ...warnings.map((w) => `<li>${inlineMarkdown(w)}</li>`),
      "</ul>",
    );
  }

  out.push(
    "<h2>Sources</h2>",
    `<p>Stacks: ${context.stacks.length > 0 ? escapeHtml(context.stacks.join(", ")) : "none"}</p>`,
    "<ul>",
  );
  for (const layer of ["project", "stack", "baseline"] as const) {
    const sources = context.sources.filter((s) => s.layer === layer);
    if (sources.length === 0) continue;
    const items = sources.map((s) =>
      s.paths && s.paths.length > 0
        ? `<code>${escapeHtml(s.id)}</code> (only ${s.paths.map((p) => `<code>${escapeHtml(p)}</code>`).join(", ")})`
        : `<code>${escapeHtml(s.id)}</code>`,
    );
    out.push(`<li>${layer}: ${items.join(", ")}</li>`);
  }
  out.push("</ul>", "</body>", "</html>");
  return `${out.join("\n")}\n`;
}
