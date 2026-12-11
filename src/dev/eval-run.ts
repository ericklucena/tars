// Has Junie run the review skill on the seeded cases and scores the reviews it saves
// (testing.md § The runner).
import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs, promisify } from "node:util";
import type { Level } from "../core/review/types.ts";
import { listCases, loadCase } from "./eval/case.ts";
import { junieVersion } from "./eval/junie.ts";
import { scoreResults, UsageError } from "./eval/results.ts";
import { formatFailures, type Manifest, runCase } from "./eval/run.ts";
import { formatReport, scoreLevels } from "./eval/score.ts";

const exec = promisify(execFile);
const LEVELS = ["quick", "standard", "deep"];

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
        level: { type: "string", default: "quick" },
        runs: { type: "string", default: "5" },
        case: { type: "string", multiple: true },
        cases: { type: "string", default: "evals/cases" },
        out: { type: "string" },
        timeout: { type: "string", default: "20" },
        junie: { type: "string", default: "junie" },
      },
      allowPositionals: false,
    });
    if (values.model === undefined || values.model === "")
      throw new UsageError("--model is required");
    if (!LEVELS.includes(values.level))
      throw new UsageError(`--level must be one of ${LEVELS.join(", ")}`);
    const level = values.level as Level;
    const runs = positive("--runs", values.runs);
    const timeoutMs = positive("--timeout", values.timeout) * 60_000;
    const out = values.out ?? `evals/results/${today()}-${level}`;
    if ((await readdir(out).catch(() => [])).length > 0) throw new UsageError(`${out}: not empty`);

    const all = await listCases(values.cases);
    const wanted = values.case ?? [];
    for (const w of wanted) {
      if (!all.some((c) => `${c.repo}/${c.name}` === w)) throw new UsageError(`${w}: no such case`);
    }
    const picked = all.filter((c) => wanted.length === 0 || wanted.includes(`${c.repo}/${c.name}`));

    const root = resolve(".");
    const junie = await junieVersion(values.junie);
    await mkdir(out, { recursive: true });
    const manifest: Manifest = {
      startedAt: new Date().toISOString(),
      finishedAt: null,
      level,
      runs,
      model: values.model,
      effort: values.effort ?? null,
      junie,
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
      const c = await loadCase(values.cases, repo, name);
      const record = { repo, case: name, runs: [] as Manifest["cases"][number]["runs"] };
      manifest.cases.push(record);
      for (let k = 1; k <= runs; k++) {
        const r = await runCase(c, k, {
          root,
          reposDir: "evals/repos",
          casesDir: values.cases,
          out,
          junie: values.junie,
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
      const cases = await scoreResults(out, values.cases);
      process.stdout.write(`${formatReport(out, scoreLevels(cases), cases)}\n`);
    }
    process.stdout.write(formatFailures(manifest));
    return 0;
  } catch (e) {
    process.stderr.write(`eval-run: ${(e as Error).message.split("\n")[0]}\n`);
    return 2;
  }
}

process.exitCode = await main();
