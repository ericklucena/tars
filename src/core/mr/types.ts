import type { Level, ReviewTarget } from "../review/types.ts";
import type { Ticket } from "../ticket.ts";

export const MR_SCHEMA_VERSION = "1.1";

export const MR_TYPES = ["feat", "fix", "refactor", "chore", "docs", "test", "perf"] as const;
export type MrType = (typeof MR_TYPES)[number];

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
  /** 1 to 5 files to open first. */
  start: { file: string; note: string }[];
  /** 0 to 5 one-line points. */
  focus: string[];
}

export type TestEvidence =
  | { kind: "test-file"; file: string; note: string }
  | { kind: "commit"; sha: string; subject: string; note: string };

export interface Risk {
  level: RiskLevel;
  reason: string;
  rollback: string;
}

/** The saved description: `.tars/mr/<timestamp>-<slug>.json`. */
export interface MrDescription {
  schemaVersion: string;
  tool: { name: "tars"; version: string };
  createdAt: string;
  target: ReviewTarget;
  ticket: Ticket | null;
  /** The saved review used as input; provenance, and what it left open. */
  review: MrReviewRef | null;
  title: MrTitle;
  summary: string;
  changes: ChangeGroup[];
  reviewerGuide: ReviewerGuide;
  testing: { evidence: TestEvidence[]; notes?: string };
  risk: Risk;
  /** Migrations, config and deployment notes; absent when not relevant. */
  deployment?: string;
  /** Screens to capture; absent when the change has no UI. */
  screenshots?: string[];
  warnings: string[];
}
