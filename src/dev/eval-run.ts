// Has Junie or Claude Code run a skill on the evaluation cases and scores or checks what it saves
// (testing.md § The runner).
import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";
import type { Level } from "../core/review/types.ts";
import { type Skill, type Tool, toolVersion } from "./eval/agent.ts";
import { listCases, loadCase } from "./eval/case.ts";
import { loadGapCase } from "./eval/gap-case.ts";
import { checkGapResults, formatGapReport } from "./eval/gap-check.ts";
import { loadMrCase } from "./eval/mr-case.ts";
import { checkMrResults, formatMrReport } from "./eval/mr-check.ts";
import { scoreResults, UsageError } from "./eval/results.ts";
import { formatFailures, type Manifest, runCase } from "./eval/run.ts";
import { formatReport, scoreLevels } from "./eval/score.ts";

const exec = promisify(execFile);
const LEVELS = ["quick", "standard", "deep"];
const SKILLS = ["review", "mr", "test-gaps"];
const TOOLS = ["junie", "claude"];

/** The default `--out`: `evals/results/<date>-<level>[-claude]`, `<date>-mr-<tool>` or `<date>-gaps-<tool>`. */
export function defaultOut(skill: Skill, tool: Tool, level: Level | null, date: string): string {
  if (skill === "mr") return `evals/results/${date}-mr-${tool}`;
  if (skill === "test-gaps") return `evals/results/${date}-gaps-${tool}`;
  return `evals/results/${date}-${level}${tool === "claude" ? "-claude" : ""}`;
}

function positive(name: string, text: string): number {
  if (!/^[1-9][0-9]*$/.test(text))
    throw new UsageError(`${name} must be a whole number of 1 or more`);
  return Number(text);
}

const today = (): string => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

async function git(...args: string[]): Promise<string> {
  const { stdout } = await exec("git", args, { encoding: "utf8" });
  return stdout.trim();
}

async function main(): Promise<number> {
  try {
    const { values } = parseArgs({
      options: {
        model: { type: "string" },
        effort: { type: "string" },
        skill: { type: "string", default: "review" },
        tool: { type: "string", default: "junie" },
        level: { type: "string" },
        runs: { type: "string" },
        case: { type: "string", multiple: true },
        cases: { type: "string" },
        out: { type: "string" },
        timeout: { type: "string", default: "20" },
        junie: { type: "string", default: "junie" },
        claude: { type: "string", default: "claude" },
      },
      allowPositionals: false,
    });
    if (values.model === undefined || values.model === "")
      throw new UsageError("--model is required");
    if (!SKILLS.includes(values.skill))
      throw new UsageError(`--skill must be one of ${SKILLS.join(", ")}`);
    if (!TOOLS.includes(values.tool))
      throw new UsageError(`--tool must be one of ${TOOLS.join(", ")}`);
    const skill = values.skill as Skill;
    const tool = values.tool as Tool;
    const command = tool === "junie" ? values.junie : values.claude;
    if (skill !== "review" && values.level !== undefined)
      throw new UsageError("--level applies to --skill review only");
    const levelText = values.level ?? "quick";
    if (!LEVELS.includes(levelText))
      throw new UsageError(`--level must be one of ${LEVELS.join(", ")}`);
    const level = skill !== "review" ? null : (levelText as Level);
    const runs = positive("--runs", values.runs ?? (skill === "review" ? "5" : "3"));
    const timeoutMs = positive("--timeout", values.timeout) * 60_000;
    const casesDir =
      values.cases ??
      (skill === "mr"
        ? "evals/mr-cases"
        : skill === "test-gaps"
          ? "evals/gap-cases"
          : "evals/cases");
    const out = values.out ?? defaultOut(skill, tool, level, today());
    if ((await readdir(out).catch(() => [])).length > 0) throw new UsageError(`${out}: not empty`);

    const all = await listCases(casesDir);
    const wanted = values.case ?? [];
    for (const w of wanted) {
      if (!all.some((c) => `${c.repo}/${c.name}` === w)) throw new UsageError(`${w}: no such case`);
    }
    const picked = all.filter((c) => wanted.length === 0 || wanted.includes(`${c.repo}/${c.name}`));

    const root = resolve(".");
    const version = await toolVersion(command);
    await mkdir(out, { recursive: true });
    const manifest: Manifest = {
      startedAt: new Date().toISOString(),
      finishedAt: null,
      skill,
      tool,
      level,
      runs,
      model: values.model,
      effort: values.effort ?? null,
      version,
      tars: (
        JSON.parse(await readFile("extensions/tars/.claude-plugin/plugin.json", "utf8")) as {
          version: string;
        }
      ).version,
      commit: await git("rev-parse", "HEAD"),
      dirty: (await git("status", "--porcelain")) !== "",
      cases: [],
    };
    const save = () =>
      writeFile(join(out, "eval-run.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    await save();

    for (const { repo, name } of picked) {
      const c =
        skill === "mr"
          ? await loadMrCase(casesDir, repo, name)
          : skill === "test-gaps"
            ? await loadGapCase(casesDir, repo, name)
            : await loadCase(casesDir, repo, name);
      const record = { repo, case: name, runs: [] as Manifest["cases"][number]["runs"] };
      manifest.cases.push(record);
      for (let k = 1; k <= runs; k++) {
        const r = await runCase(c, k, {
          root,
          reposDir: "evals/repos",
          casesDir,
          out,
          skill,
          tool,
          command,
          model: values.model,
          effort: values.effort,
          level,
          timeoutMs,
        });
        record.runs.push(r);
        await save();
        process.stderr.write(
          `eval-run: ${repo}/${name} run ${k}/${runs}: ${r.outcome} (${r.seconds}s)\n`,
        );
      }
    }
    manifest.finishedAt = new Date().toISOString();
    await save();

    const saved = manifest.cases.some((c) => c.runs.some((r) => r.outcome === "saved"));
    if (saved) {
      if (skill === "mr") {
        process.stdout.write(formatMrReport(out, await checkMrResults(out, casesDir)));
      } else if (skill === "test-gaps") {
        process.stdout.write(formatGapReport(out, await checkGapResults(out, casesDir)));
      } else {
        const cases = await scoreResults(out, casesDir);
        process.stdout.write(`${formatReport(out, scoreLevels(cases), cases)}\n`);
      }
    }
    process.stdout.write(formatFailures(manifest));
    return 0;
  } catch (e) {
    process.stderr.write(`eval-run: ${(e as Error).message.split("\n")[0]}\n`);
    return 2;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main();
