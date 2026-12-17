import { checkDiagram } from "../diagram/check.ts";
import type { Diagram } from "../diagram/types.ts";
import type { DraftProblem } from "../review/check.ts";
import type { Target } from "../target/resolve.ts";
import { commitsByPrefix, type MrDraft } from "./draft.ts";
import { MR_DEPLOYMENT_DIAGRAM_KIND, MR_DIAGRAM_KINDS, MR_DIAGRAM_MAX_PARTS } from "./types.ts";

const parts = (d: Diagram): number =>
  d.kind === "sequence"
    ? d.participants.length
    : d.kind === "component"
      ? d.nodes.length
      : d.kind === "er"
        ? d.entities.length
        : 0;

type DiagramKey = "approach" | "before" | "deployment";

/** The kinds, sizes and inner checks of the description's diagrams. */
function diagramChecks(draft: MrDraft): DraftProblem[] {
  const out: DraftProblem[] = [];
  const { approach, before, deployment } = draft.diagrams ?? {};
  if (approach && !(MR_DIAGRAM_KINDS as readonly string[]).includes(approach.kind)) {
    out.push({
      path: "diagrams.approach.kind",
      message: `a description's diagram is a sequence or component diagram, not ${approach.kind}`,
    });
  }
  if (approach && before && before.kind !== approach.kind) {
    out.push({
      path: "diagrams.before.kind",
      message: `the before diagram is a ${approach.kind} diagram, like the approach's, not ${before.kind}`,
    });
  }
  if (deployment && deployment.kind !== MR_DEPLOYMENT_DIAGRAM_KIND) {
    out.push({
      path: "diagrams.deployment.kind",
      message: `the deployment diagram is an er diagram, not ${deployment.kind}`,
    });
  }
  if (deployment && draft.deployment === undefined) {
    out.push({
      path: "diagrams.deployment",
      message: "only with deployment notes; add them or leave the diagram out",
    });
  }
  // a kind refused above, or a before of another kind, is not looked into
  const looked = (
    [
      ["approach", approach],
      ["before", before],
      ["deployment", deployment],
    ] as const
  ).filter(
    (e): e is readonly [DiagramKey, Diagram] =>
      e[1] !== undefined &&
      (e[0] === "deployment"
        ? e[1].kind === MR_DEPLOYMENT_DIAGRAM_KIND
        : (MR_DIAGRAM_KINDS as readonly string[]).includes(e[1].kind) &&
          (e[0] === "approach" || approach === undefined || e[1].kind === approach.kind)),
  );
  // the Spec's order: the part limits of all, then the inner checks of each
  for (const [key, d] of looked) {
    const n = parts(d);
    if (n > MR_DIAGRAM_MAX_PARTS) {
      out.push({ path: `diagrams.${key}`, message: `${n} parts; at most ${MR_DIAGRAM_MAX_PARTS}` });
    }
  }
  for (const [key, d] of looked) {
    for (const p of checkDiagram(d)) {
      out.push({
        path: p.path === "" ? `diagrams.${key}` : `diagrams.${key}.${p.path}`,
        message: p.message,
      });
    }
  }
  return out;
}

/** What a model writes when a section does not apply; the section must be left out (M1). */
const PLACEHOLDERS = new Set(["n/a", "na", "none", "not applicable", "tbd", "-"]);

/** The title's limit, as in the saved schema. */
export const TITLE_MAX = 200;

export function isPlaceholder(text: string): boolean {
  const t = text.trim();
  const bare = (t.endsWith(".") ? t.slice(0, -1) : t).trim().toLowerCase();
  return PLACEHOLDERS.has(bare);
}

/** Every text field of a draft with its path, for the placeholder check. */
export function texts(d: MrDraft): [string, string][] {
  const out: [string, string][] = [
    ["title.summary", d.title.summary],
    ["summary", d.summary],
    ["approach", d.approach],
  ];
  for (const [i, g] of (d.changes ?? []).entries()) {
    out.push([`changes[${i}].area`, g.area]);
    for (const [j, item] of g.items.entries()) out.push([`changes[${i}].items[${j}]`, item]);
  }
  for (const [i, s] of d.reviewerGuide.start.entries()) {
    out.push([`reviewerGuide.start[${i}].note`, s.note]);
  }
  for (const [i, s] of (d.reviewerGuide.skip ?? []).entries()) {
    out.push([`reviewerGuide.skip[${i}].note`, s.note]);
  }
  for (const [i, f] of d.reviewerGuide.focus.entries()) out.push([`reviewerGuide.focus[${i}]`, f]);
  for (const [i, q] of (d.reviewerGuide.questions ?? []).entries()) {
    out.push([`reviewerGuide.questions[${i}]`, q]);
  }
  for (const [i, k] of (d.knownIssues ?? []).entries()) out.push([`knownIssues[${i}]`, k]);
  for (const [i, e] of d.testing.evidence.entries())
    out.push([`testing.evidence[${i}].note`, e.note]);
  if (d.testing.notes !== undefined) out.push(["testing.notes", d.testing.notes]);
  out.push(["risk.reason", d.risk.reason], ["risk.rollback", d.risk.rollback]);
  if (d.deployment !== undefined) out.push(["deployment", d.deployment]);
  for (const [i, s] of (d.screenshots ?? []).entries()) out.push([`screenshots[${i}]`, s]);
  return out;
}

/**
 * The checks a schema cannot make: files and commits are the target's, no text is a placeholder,
 * and the built title fits. `titleText` is the title as `buildTitle` made it, ticket key included.
 */
export function checkMrDraft(draft: MrDraft, target: Target, titleText: string): DraftProblem[] {
  const problems: DraftProblem[] = [];
  const changed = new Set(target.files.map((f) => f.path));
  const notChanged = (path: string, file: string): void => {
    if (!changed.has(file)) {
      problems.push({ path, message: `not a changed file of the target: ${file}` });
    }
  };

  for (const [i, s] of draft.reviewerGuide.start.entries()) {
    notChanged(`reviewerGuide.start[${i}].file`, s.file);
  }
  const starts = new Set(draft.reviewerGuide.start.map((s) => s.file));
  for (const [i, s] of (draft.reviewerGuide.skip ?? []).entries()) {
    const path = `reviewerGuide.skip[${i}].file`;
    notChanged(path, s.file);
    if (starts.has(s.file)) {
      problems.push({ path, message: `also in reviewerGuide.start: ${s.file}` });
    }
  }
  for (const [i, e] of draft.testing.evidence.entries()) {
    if (e.kind === "test-file") {
      notChanged(`testing.evidence[${i}].file`, e.file);
      continue;
    }
    const hits = commitsByPrefix(target, e.sha).length;
    const path = `testing.evidence[${i}].sha`;
    if (hits === 0) {
      const why = target.kind === "worktree" ? " (the working tree has no commits)" : "";
      problems.push({ path, message: `not a commit of the target: ${e.sha}${why}` });
    } else if (hits > 1) {
      problems.push({ path, message: `matches several commits of the target: ${e.sha}` });
    }
  }
  problems.push(...diagramChecks(draft));
  for (const [path, text] of texts(draft)) {
    if (isPlaceholder(text)) {
      problems.push({ path, message: `leave the section out instead of writing "${text.trim()}"` });
    }
  }
  if (titleText.length > TITLE_MAX) {
    problems.push({
      path: "title.summary",
      message: `the title is ${titleText.length} characters with the key; the limit is ${TITLE_MAX}`,
    });
  }
  return problems;
}
