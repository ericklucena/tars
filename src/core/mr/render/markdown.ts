import { renderMermaid } from "../../diagram/render/mermaid.ts";
import type { Diagram } from "../../diagram/types.ts";
import { code, escapeText, fence } from "../../markdown.ts";
import { plural } from "../../review/render/words.ts";
import type { MrDescription, MrTicket, TestEvidence } from "../types.ts";

const sha7 = (sha: string): string => sha.slice(0, 7);

const mermaid = (d: Diagram): string => fence(renderMermaid(d).trimEnd(), "", "mermaid");

/** The approach's diagram, after a before diagram when there is one. */
function diagramBlocks(mr: MrDescription): string[] {
  const { approach, before } = mr.diagrams ?? {};
  if (approach === undefined) return [];
  if (before === undefined) return [mermaid(approach)];
  return ["**Before**", mermaid(before), "**After**", mermaid(approach)];
}

/** The ticket as the first paragraph of the summary; null without a key. */
function ticketLine(ticket: MrTicket | null): string | null {
  if (ticket === null) return null;
  const key =
    escapeText(ticket.key) + (ticket.summary === null ? "" : `: ${escapeText(ticket.summary)}`);
  const url = ticket.url?.replaceAll("(", "%28").replaceAll(")", "%29").replaceAll(" ", "%20");
  const link = url === undefined ? key : `[${key}](${url})`;
  const others =
    ticket.others.length > 0 ? ` (also ${ticket.others.map(escapeText).join(", ")})` : "";
  return `**Ticket:** ${link}${others}`;
}

function evidenceLine(e: TestEvidence): string {
  if (e.kind === "test-file") return `- Test file ${code(e.file)}: ${e.note}`;
  const subject = e.subject === "" ? "" : ` ${escapeText(e.subject)}`;
  return `- Commit ${code(sha7(e.sha))}${subject}: ${e.note}`;
}

function testedSection(mr: MrDescription): string {
  const { evidence, notes } = mr.testing;
  const tested: string[] =
    evidence.length > 0
      ? evidence.map(evidenceLine)
      : ["No evidence of testing in the changed files or the commit messages."];
  if (notes !== undefined) tested.push("", notes);
  return tested.join("\n");
}

const section = (name: string, body: string): string => `## ${name}\n\n${body}`;

/** Summary, with the ticket line first when there is a key. */
function summarySection(mr: MrDescription, extra: string[] = []): string {
  const ticket = ticketLine(mr.ticket);
  return section(
    "Summary",
    [...(ticket === null ? [] : [ticket]), mr.summary, ...extra].join("\n\n"),
  );
}

/** A small change: summary and approach, testing, risk in one line. */
function renderShort(mr: MrDescription): string[] {
  const { level, reason, rollback } = mr.risk;
  return [
    summarySection(mr, [mr.approach]),
    section("How it was tested", testedSection(mr)),
    section("Risk and rollback", `**Risk: ${level}.** ${reason} **Rollback:** ${rollback}`),
  ];
}

function renderFull(mr: MrDescription): string[] {
  const out = [summarySection(mr)];

  const approach = [mr.approach, ...diagramBlocks(mr)];
  if (mr.changes !== undefined) {
    const groups = mr.changes
      .map((g) => [`**${escapeText(g.area)}**`, ...g.items.map((i) => `- ${i}`)].join("\n"))
      .join("\n\n");
    approach.push(
      `<details>\n<summary>Changes (${plural(mr.changes.length, "area")})</summary>\n\n${groups}\n\n</details>`,
    );
  }
  out.push(section("Approach", approach.join("\n\n")));

  const { start, skip, focus, questions } = mr.reviewerGuide;
  const guide = [
    ["Read in this order:", ...start.map((s, i) => `${i + 1}. ${code(s.file)}: ${s.note}`)],
  ];
  if (skip !== undefined) {
    guide.push(["Can be skipped:", ...skip.map((s) => `- ${code(s.file)}: ${s.note}`)]);
  }
  if (focus.length > 0) guide.push(["What matters:", ...focus.map((f) => `- ${f}`)]);
  if (questions !== undefined) {
    guide.push(["Questions for the reviewer:", ...questions.map((q) => `- ${q}`)]);
  }
  out.push(section("Reviewer guide", guide.map((b) => b.join("\n")).join("\n\n")));

  if (mr.knownIssues !== undefined) {
    out.push(section("Known issues", mr.knownIssues.map((k) => `- ${k}`).join("\n")));
  }
  out.push(section("How it was tested", testedSection(mr)));
  out.push(
    section(
      "Risk and rollback",
      `**Risk: ${mr.risk.level}.** ${mr.risk.reason}\n\n**Rollback:** ${mr.risk.rollback}`,
    ),
  );
  if (mr.deployment !== undefined) {
    const er = mr.diagrams?.deployment;
    const body = [mr.deployment, ...(er === undefined ? [] : [mermaid(er)])];
    out.push(section("Migrations and deployment", body.join("\n\n")));
  }
  if (mr.screenshots !== undefined) {
    out.push(section("Screenshots", mr.screenshots.map((s) => `- [ ] ${s}`).join("\n")));
  }
  return out;
}

/**
 * The description body, ready to paste into the MR (M1), in the form the script chose. The title
 * is not in it: it has its own field. A pure function of the saved JSON; no humor, no footer.
 */
export function renderMrMarkdown(mr: MrDescription): string {
  const sections = mr.form === "short" ? renderShort(mr) : renderFull(mr);
  return `${sections.join("\n\n")}\n`;
}
