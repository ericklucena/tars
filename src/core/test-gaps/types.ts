import type { NotReviewed, Review, ReviewTarget } from "../review/types.ts";

export const TEST_GAPS_SCHEMA_VERSION = "1.0";

export const RISKS = ["high", "medium", "low"] as const;
export type Risk = (typeof RISKS)[number];

export const TEST_KINDS = ["unit", "integration", "end-to-end"] as const;
export type TestKind = (typeof TEST_KINDS)[number];

export type RiskCounts = Record<Risk, number>;

/** Always the new version of the project, so there is no side. */
export interface GapLocation {
  file: string;
  startLine?: number;
  endLine?: number;
}

export interface ExistingTest {
  file: string;
  /** One line, at most 300 characters. */
  note: string;
}

export interface SuggestedTest {
  name: string;
  kind: TestKind;
  file: string;
  checks: string;
  code?: string;
}

export interface Gap {
  id: string;
  risk: Risk;
  title: string;
  detail: string;
  location: GapLocation;
  /** Whether the target changes the file; false is code the change relies on. */
  changed: boolean;
  evidence: string;
  /** At most 5. */
  existing: ExistingTest[];
  /** 1 to 5. */
  tests: SuggestedTest[];
}

/** The saved report: `.tars/test-gaps/<timestamp>-<slug>.json`. */
export interface TestGaps {
  schemaVersion: string;
  tool: { name: "tars"; version: string };
  createdAt: string;
  target: ReviewTarget;
  context: Review["context"];
  summary: { headline: string; counts: RiskCounts };
  gaps: Gap[];
  coverage: { notReviewed: NotReviewed[] };
  warnings: string[];
}
