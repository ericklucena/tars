import type { Severity } from "../guidelines/rules.ts";
import type { Source } from "../guidelines/types.ts";
import type { Target } from "../target/resolve.ts";

export const REVIEW_SCHEMA_VERSION = "1.3";

export const LEVELS = ["quick", "standard", "deep"] as const;
export type Level = (typeof LEVELS)[number];

/** The baseline areas, which are also the `deep` reviewers (plus `general`). */
export const AREAS = [
  "correctness",
  "security",
  "performance",
  "maintainability",
  "tests",
  "general",
] as const;
export type Area = (typeof AREAS)[number];

export const CONFIDENCES = ["high", "medium", "low"] as const;
export type Confidence = (typeof CONFIDENCES)[number];

export const NOT_REVIEWED_REASONS = ["ignored", "binary", "too-large", "not-reached"] as const;
export type NotReviewedReason = (typeof NOT_REVIEWED_REASONS)[number];

export const ALIGNMENT_STATUSES = ["not-run", "skipped", "checked"] as const;
export type AlignmentStatus = (typeof ALIGNMENT_STATUSES)[number];

/** In the order a review lists them. */
export const MISMATCH_KINDS = ["unmet", "partial", "beyond"] as const;
export type MismatchKind = (typeof MISMATCH_KINDS)[number];

export type Counts = Record<Severity, number>;

/** The target as saved: no absolute root, and commits and warnings are left out. */
export type ReviewTarget = Omit<Target, "root" | "commits" | "warnings">;

/** A guideline source as saved: no machine-specific path or size. */
export type SourceRecord = Omit<Source, "path" | "bytes">;

export interface Location {
  file: string;
  /** `startLine`, `endLine` and `side` come together or not at all. */
  startLine?: number;
  endLine?: number;
  side?: "new" | "old";
}

export interface Suggestion {
  text: string;
  /** Replacement for the located lines on the `new` side. */
  code?: string;
  /**
   * The located lines on the `new` side, which `code` replaces. Written by the `review` script,
   * never by the model: the draft schema refuses it. Left out when over 4000 characters.
   */
  original?: string;
}

/** A place a finding relies on outside its located lines; read in the new version. */
export interface Related {
  file: string;
  startLine?: number;
  endLine?: number;
  evidence: string;
}

export interface Finding {
  id: string;
  severity: Severity;
  area: Area;
  title: string;
  detail: string;
  location: Location;
  evidence: string;
  suggestion?: Suggestion;
  confidence: Confidence;
  /** `<folder>/<area>#<id>`, `baseline/general` or `project:<source id>`. */
  rule: string;
  /** The guideline sentence relied on; required when `rule` starts with `project:`. */
  ruleText?: string;
  reviewer?: Exclude<Area, "general">;
  /** At most 5. */
  related?: Related[];
}

export interface NotReviewed {
  path: string;
  reason: NotReviewedReason;
  detail?: string;
}

export interface Coverage {
  notReviewed: NotReviewed[];
}

export interface Verification {
  ran: boolean;
  dropped: number;
}

/** A place a mismatch is about, read in the new version. */
export interface MismatchLocation {
  file: string;
  /** `startLine` and `endLine` come together or not at all. */
  startLine?: number;
  endLine?: number;
}

/** A way the change differs from the ticket, as the model writes it. */
export interface DraftMismatch {
  kind: MismatchKind;
  title: string;
  detail: string;
  /** One of `compared`, verbatim: required for `unmet` and `partial`, absent for `beyond`. */
  criterion?: string;
  location?: MismatchLocation;
}

export interface Mismatch extends DraftMismatch {
  /** `M1`, `M2`, …, numbered by the script. */
  id: string;
}

/** The ticket a review was compared with, from the ticket record. */
export interface AlignedTicket {
  key: string;
  url: string | null;
  summary: string;
}

export type TicketAlignment =
  | { status: "not-run" }
  | { status: "skipped"; reason: string }
  | { status: "checked"; ticket: AlignedTicket; compared: string[]; mismatches: Mismatch[] };

export interface Review {
  schemaVersion: string;
  tool: { name: "tars"; version: string };
  createdAt: string;
  level: Level;
  target: ReviewTarget;
  context: { stacks: string[]; sources: SourceRecord[] };
  summary: { headline: string; counts: Counts };
  findings: Finding[];
  verification: Verification;
  coverage: Coverage;
  ticketAlignment: TicketAlignment;
  warnings: string[];
}
