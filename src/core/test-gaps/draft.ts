import { localIso, type ReviewContext, sourceRecord } from "../review/draft.ts";
import type { NotReviewed } from "../review/types.ts";
import type { Target } from "../target/resolve.ts";
import {
  type Gap,
  RISKS,
  type RiskCounts,
  TEST_GAPS_SCHEMA_VERSION,
  type TestGaps,
} from "./types.ts";

/** A gap as the model writes it: no id, and `changed` is the script's. */
export type DraftGap = Omit<Gap, "id" | "changed">;

export interface TestGapsDraft {
  headline: string;
  gaps: DraftGap[];
  /** Only `not-reached` entries: the scope lists the others. */
  notReviewed?: NotReviewed[];
}

type Ranked = DraftGap & { changed: boolean };

const byCodePoint = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Risk first, then changed before not changed, then file, then first line (a gap about a whole
 * file comes first), then title. Gaps equal on all five keep the order the model gave them.
 */
export function sortGaps(gaps: Ranked[]): Ranked[] {
  return gaps
    .map((gap, index) => ({ gap, index }))
    .sort((a, b) => {
      const x = a.gap;
      const y = b.gap;
      return (
        RISKS.indexOf(x.risk) - RISKS.indexOf(y.risk) ||
        Number(y.changed) - Number(x.changed) ||
        byCodePoint(x.location.file, y.location.file) ||
        (x.location.startLine ?? 0) - (y.location.startLine ?? 0) ||
        byCodePoint(x.title, y.title) ||
        a.index - b.index
      );
    })
    .map((e) => e.gap);
}

/** Builds the report from the model's draft and everything the script knows. */
export function buildTestGaps(opts: {
  draft: TestGapsDraft;
  target: Target;
  /** What the scope left out; the draft's own entries are added to it. */
  scope: NotReviewed[];
  context: ReviewContext;
  version: string;
  now: Date;
}): TestGaps {
  const { draft, target, context } = opts;
  const changedFiles = new Set(
    target.files.filter((f) => f.status !== "deleted").map((f) => f.path),
  );
  const ranked = sortGaps(
    draft.gaps.map((g) => ({ ...g, changed: changedFiles.has(g.location.file) })),
  );
  const gaps: Gap[] = ranked.map((g, i) => ({ id: `G${i + 1}`, ...g }));
  const counts: RiskCounts = { high: 0, medium: 0, low: 0 };
  for (const g of gaps) counts[g.risk]++;
  const { root: _root, commits: _commits, warnings: targetWarnings, ...kept } = target;
  return {
    schemaVersion: TEST_GAPS_SCHEMA_VERSION,
    tool: { name: "tars", version: opts.version },
    createdAt: localIso(opts.now),
    target: kept,
    context: {
      stacks: context.stacks,
      sources: context.layers.flatMap((l) => l.sources.map(sourceRecord)),
    },
    summary: { headline: draft.headline, counts },
    gaps,
    coverage: {
      notReviewed: [...opts.scope, ...(draft.notReviewed ?? [])].sort((a, b) =>
        byCodePoint(a.path, b.path),
      ),
    },
    warnings: [...targetWarnings, ...context.warnings],
  };
}
