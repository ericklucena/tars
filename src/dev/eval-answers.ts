// Writes the answer file of every run in a results folder that has a log and no answer
// (testing.md § The runner).
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Tool } from "./eval/agent.ts";
import { ANSWER_SUFFIX, writeAnswer } from "./eval/answer.ts";
import { listCases } from "./eval/case.ts";
import { UsageError } from "./eval/results.ts";

async function main(): Promise<number> {
  try {
    const { positionals } = parseArgs({ allowPositionals: true });
    const [results, ...extra] = positionals;
    if (results === undefined || extra.length > 0) {
      throw new UsageError("usage: eval-answers <results>");
    }
    if (!existsSync(results)) throw new UsageError(`${results}: no such folder`);
    if (!existsSync(join(results, "eval-run.json"))) {
      throw new UsageError(`${results}: no eval-run.json`);
    }
    const manifest = JSON.parse(await readFile(join(results, "eval-run.json"), "utf8")) as {
      tool?: Tool;
    };
    const tool: Tool = manifest.tool === "claude" ? "claude" : "junie";
    let written = 0;
    let without = 0;
    for (const { repo, name } of await listCases(results)) {
      const dir = join(results, repo, name);
      for (const file of (await readdir(dir)).filter((n) => n.endsWith(".log")).sort()) {
        const base = join(dir, file.slice(0, -".log".length));
        if (existsSync(`${base}${ANSWER_SUFFIX}`)) continue;
        if (await writeAnswer(base, tool)) written++;
        else without++;
      }
    }
    process.stdout.write(`eval-answers: ${written} written, ${without} without an answer\n`);
    return 0;
  } catch (e) {
    process.stderr.write(`eval-answers: ${(e as Error).message.split("\n")[0]}\n`);
    return 2;
  }
}

process.exitCode = await main();
