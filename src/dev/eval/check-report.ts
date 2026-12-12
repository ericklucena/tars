// The totals and the report layout the MR and test-gap checkers share (testing.md § MR
// description evaluation).
export interface RunLike {
  file: string;
  failed: { check: string; problem: string }[];
  /** The checks that applied to this run. */
  checks: string[];
  /** Non-blank lines after the chat block; `null` with no answer file or no block found. */
  after: number | null;
}
export interface CaseLike {
  repo: string;
  case: string;
  runs: RunLike[];
}
export interface Totals {
  checks: Record<string, { passed: number; runs: number }>;
  all: { passed: number; runs: number };
}

export function totalsOf(cases: CaseLike[]): Totals {
  const checks: Totals["checks"] = {};
  const all = { passed: 0, runs: 0 };
  for (const c of cases) {
    for (const r of c.runs) {
      all.runs++;
      if (r.failed.length === 0) all.passed++;
      for (const id of r.checks) {
        const t = checks[id] ?? { passed: 0, runs: 0 };
        checks[id] = t;
        t.runs++;
        if (!r.failed.some((f) => f.check === id)) t.passed++;
      }
    }
  }
  return { checks, all };
}

/** One row per check that ran (in `order`), `all checks`, and `text after the block` when known. */
export function countLines(order: readonly string[], cases: CaseLike[]): string[] {
  const t = totalsOf(cases);
  const width = Math.max(...order.map((c) => c.length), "all checks".length);
  const count = (x: { passed: number; runs: number }) => `${x.passed}/${x.runs}`;
  const rows: [string, string][] = order.flatMap((id) => {
    const x = t.checks[id];
    return x === undefined ? [] : [[id, count(x)] as [string, string]];
  });
  rows.push(["all checks", count(t.all)]);
  const numWidth = Math.max(...rows.map(([, n]) => n.length));
  const lines = rows.map(([name, n]) => `  ${name.padEnd(width)}   ${n.padStart(numWidth)}`);
  const afters = cases.flatMap((c) => c.runs).flatMap((r) => (r.after === null ? [] : [r.after]));
  if (afters.length > 0) {
    const text = afters.filter((n) => n > 0).length;
    const long = afters.filter((n) => n > 1).length;
    lines.push(
      `  text after the block   ${text}/${afters.length} runs (more than one line: ${long})`,
    );
  }
  return lines;
}

/** Each case with a failed run, then each failed check of each run with its problem. */
export function failureLines(cases: CaseLike[]): string[] {
  const lines: string[] = [];
  for (const c of cases) {
    const bad = c.runs.filter((r) => r.failed.length > 0);
    if (bad.length === 0) continue;
    lines.push("", `${c.repo}/${c.case} (${c.runs.length} runs)`);
    for (const r of bad) {
      for (const f of r.failed) lines.push(`  ${r.file}  ${f.check.padEnd(12)} ${f.problem}`);
    }
  }
  return lines;
}
