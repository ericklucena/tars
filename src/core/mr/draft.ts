import { localIso } from "../review/draft.ts";
import type { Target } from "../target/resolve.ts";
import type { Ticket } from "../ticket.ts";
import { mrForm } from "./form.ts";
import { buildTitle } from "./title.ts";
import {
  type ChangeGroup,
  MR_SCHEMA_VERSION,
  type MrDescription,
  type MrDiagrams,
  type MrReviewRef,
  type MrType,
  type ReviewerGuide,
  type Risk,
  type TestEvidence,
} from "./types.ts";

/** What the model writes: a commit is named by a prefix, and the title has no text yet. */
export type DraftEvidence =
  | { kind: "test-file"; file: string; note: string }
  | { kind: "commit"; sha: string; note: string };

export interface MrDraft {
  title: { type: MrType; summary: string };
  summary: string;
  approach: string;
  changes?: ChangeGroup[];
  reviewerGuide: ReviewerGuide;
  knownIssues?: string[];
  diagrams?: MrDiagrams;
  testing: { evidence: DraftEvidence[]; notes?: string };
  risk: Risk;
  deployment?: string;
  screenshots?: string[];
}

/** The commits of `target` whose hash starts with `prefix`. */
export function commitsByPrefix(target: Pick<Target, "commits">, prefix: string) {
  return target.commits.filter((c) => c.sha.startsWith(prefix));
}

function expand(e: DraftEvidence, target: Pick<Target, "commits">): TestEvidence {
  if (e.kind === "test-file") return e;
  const [commit] = commitsByPrefix(target, e.sha);
  if (commit === undefined) throw new Error(`not a commit of the target: ${e.sha}`);
  return { kind: "commit", sha: commit.sha, subject: commit.subject, note: e.note };
}

/** Builds the description from the model's draft and everything the script knows. */
export function buildMr(opts: {
  draft: MrDraft;
  target: Target;
  ticket: Ticket | null;
  /** The title of the ticket record, when one was read. */
  ticketSummary?: string | null;
  review: MrReviewRef | null;
  titleFormat: string;
  /** `review.ignore`: files the form does not count. */
  ignore: string[];
  version: string;
  now: Date;
}): MrDescription {
  const { draft, target, ticket } = opts;
  const { root: _root, commits: _commits, warnings, ...kept } = target;
  const { notes } = draft.testing;
  return {
    schemaVersion: MR_SCHEMA_VERSION,
    tool: { name: "tars", version: opts.version },
    createdAt: localIso(opts.now),
    target: kept,
    ticket: ticket === null ? null : { ...ticket, summary: opts.ticketSummary ?? null },
    review: opts.review,
    form: mrForm(draft, target.files, opts.ignore),
    title: {
      ...draft.title,
      text: buildTitle(opts.titleFormat, { key: ticket?.key ?? null, ...draft.title }),
    },
    summary: draft.summary,
    approach: draft.approach,
    ...(draft.changes === undefined ? {} : { changes: draft.changes }),
    reviewerGuide: draft.reviewerGuide,
    ...(draft.knownIssues === undefined ? {} : { knownIssues: draft.knownIssues }),
    ...(draft.diagrams === undefined ? {} : { diagrams: draft.diagrams }),
    testing: {
      evidence: draft.testing.evidence.map((e) => expand(e, target)),
      ...(notes === undefined ? {} : { notes }),
    },
    risk: draft.risk,
    ...(draft.deployment === undefined ? {} : { deployment: draft.deployment }),
    ...(draft.screenshots === undefined ? {} : { screenshots: draft.screenshots }),
    warnings,
  };
}
