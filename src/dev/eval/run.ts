// One evaluation run: a case repository, an agent, and what it saved (testing.md § The runner).
import { cp, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Level } from "../../core/review/types.ts";
import { claudeArgs, runAgent, type Skill, type Tool, taskText } from "./agent.ts";
import { writeAnswer } from "./answer.ts";
import type { EvalCase } from "./case.ts";
import type { GapCase } from "./gap-case.ts";
import { junieArgs, writeExtensionsFile } from "./junie.ts";
import type { MrCase } from "./mr-case.ts";
import { buildMrCaseRepo } from "./mr-repo.ts";
import { buildCaseRepo } from "./repo.ts";

export type Outcome =
  | "saved"
  | "no-review"
  | "several-reviews"
  | "no-description"
  | "several-descriptions"
  | "no-report"
  | "several-reports"
  | "timeout";

export interface RunRecord {
  run: number;
  outcome: Outcome;
  exitCode: number | null;
  seconds: number;
}

export interface Manifest {
  startedAt: string;
  finishedAt: string | null;
  skill: Skill;
  tool: Tool;
  level: Level | null;
  runs: number;
  model: string;
  effort: string | null;
  version: string;
  tars: string;
  commit: string;
  dirty: boolean;
  cases: { repo: string; case: string; runs: RunRecord[] }[];
}

export interface RunOptions {
  /** This repository's root: the marketplace Junie installs `tars` from, or the plugin's parent. */
  root: string;
  reposDir: string;
  casesDir: string;
  out: string;
  skill: Skill;
  tool: Tool;
  /** The agent's executable. */
  command: string;
  model: string;
  effort?: string;
  level: Level | null;
  timeoutMs: number;
}

/**
 * Copies the one `.json` under `<project>/.tars/<folder>/` to `<dest>.json`, and with `withMd` the
 * `.md` beside it to `<dest>.md` when there is one.
 */
export async function collectOne(
  project: string,
  folder: "reviews" | "mr" | "test-gaps",
  dest: string,
  withMd: boolean,
): Promise<"saved" | "none" | "several"> {
  const dir = join(project, ".tars", folder);
  const files = (await readdir(dir).catch(() => [])).filter((n) => n.endsWith(".json"));
  if (files.length === 0) return "none";
  if (files.length > 1) return "several";
  const name = files[0] as string;
  await mkdir(join(dest, ".."), { recursive: true });
  await cp(join(dir, name), `${dest}.json`);
  if (withMd) {
    await cp(join(dir, `${name.slice(0, -".json".length)}.md`), `${dest}.md`).catch(() => {});
  }
  return "saved";
}

const OUTCOMES = {
  review: { none: "no-review", several: "several-reviews" },
  mr: { none: "no-description", several: "several-descriptions" },
  "test-gaps": { none: "no-report", several: "several-reports" },
} as const;

const FOLDERS = { review: "reviews", mr: "mr", "test-gaps": "test-gaps" } as const;

/** Run number `k` of case `c`. Temporary folders are removed whatever happens. */
export async function runCase(
  c: EvalCase | MrCase | GapCase,
  k: number,
  o: RunOptions,
): Promise<RunRecord> {
  const config = await mkdtemp(join(tmpdir(), "tars-evalcfg-"));
  let dir: string | undefined;
  try {
    let ticketFile: string | null;
    ({ dir, ticketFile } =
      o.skill === "mr"
        ? await buildMrCaseRepo(c as MrCase, { reposDir: o.reposDir, casesDir: o.casesDir })
        : await buildCaseRepo(c as EvalCase | GapCase, {
            reposDir: o.reposDir,
            casesDir: o.casesDir,
          }));
    const task = taskText(o.tool, o.skill, o.level, ticketFile);
    const base = join(o.out, c.repo, c.name, `run-${k}`);
    let args: string[];
    let env: NodeJS.ProcessEnv;
    if (o.tool === "junie") {
      await writeExtensionsFile(dir, o.root);
      args = junieArgs({ project: dir, model: o.model, effort: o.effort, task });
      env = { ...process.env, XDG_CONFIG_HOME: config, JUNIE_TRUST_PROJECT: "true" };
    } else {
      args = claudeArgs({ root: o.root, model: o.model, effort: o.effort, task });
      env = { ...process.env };
    }
    const ran = await runAgent({
      command: o.command,
      args,
      cwd: dir,
      env,
      log: `${base}.log`,
      timeoutMs: o.timeoutMs,
    });
    let outcome: Outcome = "timeout";
    if (!ran.timedOut) {
      await writeAnswer(base, o.tool);
      const got = await collectOne(dir, FOLDERS[o.skill], base, o.skill !== "review");
      outcome = got === "saved" ? "saved" : OUTCOMES[o.skill][got];
    }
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
