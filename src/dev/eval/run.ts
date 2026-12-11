// One evaluation run: a case repository, Junie, and the review it saved (testing.md § The runner).
import { cp, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Level } from "../../core/review/types.ts";
import type { EvalCase } from "./case.ts";
import { junieArgs, runJunie, writeExtensionsFile } from "./junie.ts";
import { buildCaseRepo } from "./repo.ts";

export type Outcome = "saved" | "no-review" | "several-reviews" | "timeout";

export interface RunRecord {
  run: number;
  outcome: Outcome;
  exitCode: number | null;
  seconds: number;
}

export interface Manifest {
  startedAt: string;
  finishedAt: string | null;
  level: Level;
  runs: number;
  model: string;
  effort: string | null;
  junie: string;
  tars: string;
  commit: string;
  dirty: boolean;
  cases: { repo: string; case: string; runs: RunRecord[] }[];
}

export interface RunOptions {
  /** This repository's root: the marketplace Junie installs `tars` from. */
  root: string;
  reposDir: string;
  casesDir: string;
  out: string;
  junie: string;
  model: string;
  effort?: string;
  level: Level;
  timeoutMs: number;
}

/** Copies the one review under `<project>/.tars/reviews/` to `dest`. */
export async function collectReview(
  project: string,
  dest: string,
): Promise<"saved" | "no-review" | "several-reviews"> {
  const dir = join(project, ".tars", "reviews");
  const files = (await readdir(dir).catch(() => [])).filter((n) => n.endsWith(".json"));
  if (files.length === 0) return "no-review";
  if (files.length > 1) return "several-reviews";
  await mkdir(join(dest, ".."), { recursive: true });
  await cp(join(dir, files[0] as string), dest);
  return "saved";
}

/** Run number `k` of case `c`. Temporary folders are removed whatever happens. */
export async function runCase(c: EvalCase, k: number, o: RunOptions): Promise<RunRecord> {
  const config = await mkdtemp(join(tmpdir(), "tars-evalcfg-"));
  let dir: string | undefined;
  try {
    ({ dir } = await buildCaseRepo(c, { reposDir: o.reposDir, casesDir: o.casesDir }));
    await writeExtensionsFile(dir, o.root);
    const base = join(o.out, c.repo, c.name, `run-${k}`);
    const ran = await runJunie({
      command: o.junie,
      args: junieArgs({ project: dir, model: o.model, effort: o.effort, level: o.level }),
      cwd: dir,
      env: { ...process.env, XDG_CONFIG_HOME: config, JUNIE_TRUST_PROJECT: "true" },
      log: `${base}.log`,
      timeoutMs: o.timeoutMs,
    });
    const outcome: Outcome = ran.timedOut ? "timeout" : await collectReview(dir, `${base}.json`);
    return { run: k, outcome, exitCode: ran.exitCode, seconds: ran.seconds };
  } finally {
    await rm(config, { recursive: true, force: true });
    if (dir !== undefined) await rm(dir, { recursive: true, force: true });
  }
}

/** `failed runs: n of total`, then one line per run that saved no review. */
export function formatFailures(m: Manifest): string {
  const lines: string[] = [];
  let total = 0;
  for (const c of m.cases) {
    for (const r of c.runs) {
      total++;
      if (r.outcome !== "saved") lines.push(`  ${c.repo}/${c.case} run-${r.run}: ${r.outcome}`);
    }
  }
  return [`failed runs: ${lines.length} of ${total}`, ...lines].join("\n").concat("\n");
}
