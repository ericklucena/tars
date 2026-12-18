import type { Diagram } from "../diagram/types.ts";
import type { Level, ReviewTarget } from "../review/types.ts";
import type { Ticket } from "../ticket.ts";

export const MR_SCHEMA_VERSION = "2.4";

export const MR_TYPES = ["feat", "fix", "refactor", "chore", "docs", "test", "perf"] as const;
export type MrType = (typeof MR_TYPES)[number];

/** How much of the description is rendered (M1); the script chooses. */
export const MR_FORMS = ["short", "full"] as const;
export type MrForm = (typeof MR_FORMS)[number];

/** The diagram kinds a description may carry. */
export const MR_DIAGRAM_KINDS = ["sequence", "component"] as const;
/** The kind of the diagram in the deployment notes. */
export const MR_DEPLOYMENT_DIAGRAM_KIND = "er" as const;
/** At most this many participants, nodes or entities in one diagram. */
export const MR_DIAGRAM_MAX_PARTS = 10;

/**
 * How the change works now, how it worked before when it restructured something, and the tables a
 * migration changes.
 */
export interface MrDiagrams {
  approach?: Diagram;
  before?: Diagram;
  /** The tables and relations a migration changes; only with deployment notes. */
  deployment?: Diagram;
}

export const RISK_LEVELS = ["low", "medium", "high"] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

/** The saved review a description was based on (M3). */
export interface MrReviewRef {
  /** Project-relative path of the review JSON. */
  file: string;
  level: Level;
  createdAt: string;
  /** The blockers and majors of that review. */
  open: { blocker: number; major: number };
}

export interface MrTitle {
  type: MrType;
  /** One line, at most 100 characters. */
  summary: string;
  /** The whole title, built from `mr.titleFormat`. */
  text: string;
}

export interface ChangeGroup {
  /** One line, at most 60 characters. */
  area: string;
  /** 1 to 15 Markdown strings. */
  items: string[];
}

export interface ReviewerGuide {
  /** The reading order: 1 to 5 files to read first, in order. */
  start: { file: string; note: string }[];
  /** 1 to 10 changed files a reviewer can skip, with why; absent when none. */
  skip?: { file: string; note: string }[];
  /** 0 to 5 one-line points. */
  focus: string[];
  /** 1 to 3 one-line decisions the author wants a second opinion on; absent when none. */
  questions?: string[];
}

export type TestEvidence =
  | { kind: "test-file"; file: string; note: string }
  | { kind: "commit"; sha: string; subject: string; note: string };

export interface Risk {
  level: RiskLevel;
  reason: string;
  rollback: string;
}

/** The ticket of the change; `summary` is its title when a ticket record was given. */
export type MrTicket = Ticket & { summary: string | null };

/** The saved description: `.tars/mr/<timestamp>-<slug>.json`. */
export interface MrDescription {
  schemaVersion: string;
  tool: { name: "tars"; version: string };
  createdAt: string;
  target: ReviewTarget;
  ticket: MrTicket | null;
  /** The saved review used as input; provenance, and what it left open. */
  review: MrReviewRef | null;
  /** The form the Markdown is rendered in. */
  form: MrForm;
  title: MrTitle;
  summary: string;
  /** Markdown: how the change works, before and after, and the key decision. */
  approach: string;
  /** Absent when the approach covers the change. */
  changes?: ChangeGroup[];
  reviewerGuide: ReviewerGuide;
  /** 1 to 5 one-line known problems or work left out; absent when none. */
  knownIssues?: string[];
  /** Absent when there are none. */
  diagrams?: MrDiagrams;
  testing: { evidence: TestEvidence[]; notes?: string };
  risk: Risk;
  /** Migrations, config and deployment notes; absent when not relevant. */
  deployment?: string;
  /** Screens to capture; absent when the change has no UI. */
  screenshots?: string[];
  warnings: string[];
}
