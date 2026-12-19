import { SEVERITIES } from "../../guidelines/rules.ts";
import { blockMarkdown, codeBlock, escapeHtml, inlineMarkdown } from "../../html.ts";
import { fenceLang } from "../../markdown.ts";
import type { Counts, Finding, Review } from "../types.ts";
import {
  alignmentRowText,
  type CheckedAlignment,
  COMPARED_TITLE_ONLY,
  comparedTitleOnly,
  locationText,
  plural,
  relatedText,
  SOURCE_LAYERS,
  shortSourceId,
  statsText,
  targetRowText,
  verdict,
} from "./words.ts";

/** Inline styles only: the page loads nothing and runs nothing (the CSP below enforces it). */
const CSS = `
/* Flexoki (stephango.com/flexoki): 600 accents on paper, 400 on black. */
:root { --fg: #100f0f; --bg: #fffcf0; --muted: #6f6e69; --line: #dad8ce; --code: #f2f0e5;
  --link: #205ea6; --added: #66800b; --removed: #af3029; --blocker: #af3029; --major: #bc5215; --minor: #8e6b01; --nit: #6f6e69; }
@media (prefers-color-scheme: dark) {
  :root { --fg: #cecdc3; --bg: #100f0f; --muted: #878580; --line: #343331; --code: #1c1b1a;
    --link: #4385be; --added: #879a39; --removed: #d14d41; --blocker: #d14d41; --major: #da702c; --minor: #d0a215; --nit: #878580; }
}
body { font: 16px/1.5 system-ui, sans-serif; color: var(--fg); background: var(--bg);
  max-width: 80rem; margin: 2rem auto; padding: 0 clamp(1rem, 3vw, 3rem); }
a, a:visited { color: var(--link); }
h1 { font-size: 1.6rem; } h2 { margin-top: 2rem; border-bottom: 1px solid var(--line); }
h3 { margin-bottom: 0.2rem; }
table { border-collapse: collapse; } th, td { text-align: left; padding: 0.2rem 0.8rem 0.2rem 0;
  vertical-align: top; border-bottom: 1px solid var(--line); }
code { background: var(--code); padding: 0 0.25em; border-radius: 3px; }
pre { background: var(--code); padding: 0.6rem; overflow-x: auto; border-radius: 4px; }
pre code { padding: 0; background: none; }
blockquote { margin-left: 0; padding-left: 1rem; border-left: 3px solid var(--line); color: var(--muted); }
.summary { display: flex; flex-wrap: wrap; gap: 0.6rem; margin: 1rem 0 0.5rem; }
.summary > div { flex: 1 1 14rem; background: var(--code); border: 1px solid var(--line);
  border-radius: 6px; padding: 0.5rem 0.8rem; }
.summary dt { color: var(--muted); font-size: 0.75em; font-weight: 600; text-transform: uppercase; }
.summary dd { margin: 0.2rem 0 0; }
.summary code { background: none; padding: 0; }
.summary .badge { display: inline-block; border: 1px solid; border-radius: 999px;
  padding: 0 0.6em; margin-right: 0.4em; }
.added { color: var(--added); } .removed { color: var(--removed); }
.created { font-size: 0.85em; }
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
const tile = (label: string, html: string): string =>
  `<div><dt>${label}</dt><dd>${html}</dd></div>`;

/** `statsText` with the added and removed line counts coloured; the signs stay. */
const statsHtml = (target: Review["target"]): string =>
  escapeHtml(statsText(target))
    .replace(/\+\d+/, '<span class="added">$&</span>')
    .replace(/-\d+$/, '<span class="removed">$&</span>');

function countBadges(counts: Counts): string {
  const badges = SEVERITIES.filter((s) => counts[s] > 0).map(
    (s) => `<span class="badge ${s}">${s} ${counts[s]}</span>`,
  );
  return badges.length > 0 ? badges.join(" ") : "no findings";
}

/**
 * The ticket alignment section of a checked review. The page links nowhere, so the ticket's
 * address is text. Ticket text is escaped; it is not Markdown.
 */
function alignmentSection(a: CheckedAlignment): string[] {
  const { key, url, summary } = a.ticket;
  const where = url === null ? "" : ` <code>${escapeHtml(url)}</code>`;
  const out = [
    "<h2>Ticket alignment</h2>",
    `<p><strong>${escapeHtml(key)}</strong> ${escapeHtml(summary)}${where}</p>`,
    ...(comparedTitleOnly(a)
      ? [`<p>${escapeHtml(COMPARED_TITLE_ONLY)}</p>`]
      : [
          "<p>Compared with:</p>",
          "<ul>",
          ...a.compared.map((c) => `<li>${escapeHtml(c)}</li>`),
          "</ul>",
        ]),
  ];
  if (a.mismatches.length === 0) return [...out, "<p>No mismatches found.</p>"];
  for (const m of a.mismatches) {
    out.push(
      `<section id="${m.id}" class="finding mismatch ${m.kind}">`,
      `<h3>${m.id} · ${m.kind} · ${inlineMarkdown(m.title)}</h3>`,
    );
    const meta: string[] = [];
    if (m.criterion !== undefined) meta.push(`Criterion: "${escapeHtml(m.criterion)}"`);
    if (m.location !== undefined)
      meta.push(`Location: ${inlineMarkdown(locationText(m.location))}`);
    if (meta.length > 0) out.push(`<p class="meta">${meta.join(" · ")}</p>`);
    out.push(blockMarkdown(m.detail), "</section>");
  }
  return out;
}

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
    '<dl class="summary">',
    tile("Findings", countBadges(summary.counts)),
    tile("Target", inlineMarkdown(targetRowText(target))),
    tile("Changes", statsHtml(target)),
    tile("Level", review.level),
    tile(
      "Verification",
      verification.ran ? `${plural(verification.dropped, "finding")} dropped` : "not run",
    ),
  ];
  if (ticketAlignment.status === "skipped") {
    out.push(tile("Ticket alignment", escapeHtml(`skipped: ${ticketAlignment.reason}`)));
  } else if (ticketAlignment.status === "checked") {
    out.push(tile("Ticket alignment", escapeHtml(alignmentRowText(ticketAlignment))));
  }
  out.push(
    "</dl>",
    `<p class="meta created">Created ${escapeHtml(
      `${review.createdAt} · TARS ${review.tool.version} · schema ${review.schemaVersion}`,
    )}</p>`,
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

  if (ticketAlignment.status === "checked") out.push(...alignmentSection(ticketAlignment));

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
  );
  for (const layer of SOURCE_LAYERS) {
    const sources = context.sources.filter((s) => s.layer === layer);
    if (sources.length === 0) continue;
    out.push(`<h3>${layer[0]?.toUpperCase()}${layer.slice(1)}</h3>`, "<ul>");
    for (const s of sources) {
      const only =
        s.paths && s.paths.length > 0
          ? ` · only ${s.paths.map((p) => `<code>${escapeHtml(p)}</code>`).join(", ")}`
          : "";
      out.push(`<li><code>${escapeHtml(shortSourceId(s.id))}</code>${only}</li>`);
    }
    out.push("</ul>");
  }
  out.push("</body>", "</html>");
  return `${out.join("\n")}\n`;
}
