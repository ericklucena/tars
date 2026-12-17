import { code, escapeText } from "../../markdown.ts";
import type { Ticket } from "../../ticket.ts";
import type { MrDescription, TestEvidence } from "../types.ts";

const sha7 = (sha: string): string => sha.slice(0, 7);

function ticketSection(ticket: Ticket | null): string {
  if (ticket === null) return "No ticket key found in the branch name or the commits.";
  const key = escapeText(ticket.key);
  const url = ticket.url?.replaceAll("(", "%28").replaceAll(")", "%29").replaceAll(" ", "%20");
  const out = [url === undefined ? key : `[${key}](${url})`];
  if (ticket.others.length > 0) {
    out.push("", `Also named: ${ticket.others.map(escapeText).join(", ")}`);
  }
  return out.join("\n");
}

function evidenceLine(e: TestEvidence): string {
  if (e.kind === "test-file") return `- Test file ${code(e.file)}: ${e.note}`;
  const subject = e.subject === "" ? "" : ` ${escapeText(e.subject)}`;
  return `- Commit ${code(sha7(e.sha))}${subject}: ${e.note}`;
}

/**
 * The description body, ready to paste into the MR (M1). The title is not in it: it has its own
 * field. A pure function of the saved JSON; no humor, no footer.
 */
export function renderMrMarkdown(mr: MrDescription): string {
  const sections: string[] = [];
  const add = (name: string, body: string): void => {
    sections.push(`## ${name}\n\n${body}`);
  };

  add("Summary", mr.summary);
  add("Ticket", ticketSection(mr.ticket));
  add("Approach", mr.approach);
  if (mr.changes !== undefined) {
    add(
      "Changes",
      mr.changes
        .map((g) => [`**${escapeText(g.area)}**`, ...g.items.map((i) => `- ${i}`)].join("\n"))
        .join("\n\n"),
    );
  }

  const { start, skip, focus, questions } = mr.reviewerGuide;
  const guide = ["Start with:", ...start.map((s) => `- ${code(s.file)}: ${s.note}`)];
  if (skip !== undefined) {
    guide.push("", "Can be skipped:", ...skip.map((s) => `- ${code(s.file)}: ${s.note}`));
  }
  if (focus.length > 0) guide.push("", "What matters:", ...focus.map((f) => `- ${f}`));
  if (questions !== undefined) {
    guide.push("", "Questions for the reviewer:", ...questions.map((q) => `- ${q}`));
  }
  add("Reviewer guide", guide.join("\n"));
  if (mr.knownIssues !== undefined) {
    add("Known issues", mr.knownIssues.map((k) => `- ${k}`).join("\n"));
  }

  const { evidence, notes } = mr.testing;
  const tested: string[] =
    evidence.length > 0
      ? evidence.map(evidenceLine)
      : ["No evidence of testing in the changed files or the commit messages."];
  if (notes !== undefined) tested.push("", notes);
  add("How it was tested", tested.join("\n"));

  add(
    "Risk and rollback",
    `**Risk: ${mr.risk.level}.** ${mr.risk.reason}\n\n**Rollback:** ${mr.risk.rollback}`,
  );
  if (mr.deployment !== undefined) add("Migrations and deployment", mr.deployment);
  if (mr.screenshots !== undefined) {
    add("Screenshots", mr.screenshots.map((s) => `- [ ] ${s}`).join("\n"));
  }
  return `${sections.join("\n\n")}\n`;
}
