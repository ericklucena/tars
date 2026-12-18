// Scores saved reviews against the seeded cases in evals/cases (testing.md § Evaluation suite).
import { parseArgs } from "node:util";
import { alignmentLevels } from "./eval/alignment.ts";
import { scoreResults, UsageError } from "./eval/results.ts";
import { formatReport, scoreLevels } from "./eval/score.ts";

async function main(): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      options: { cases: { type: "string", default: "evals/cases" }, json: { type: "boolean" } },
      allowPositionals: true,
    });
    const [results, ...extra] = positionals;
    if (results === undefined || extra.length > 0) {
      throw new UsageError("usage: eval-score <results> [--cases <dir>] [--json]");
    }
    const cases = await scoreResults(results, values.cases);
    const levels = scoreLevels(cases);
    const alignment = alignmentLevels(cases);
    process.stdout.write(
      values.json
        ? `${JSON.stringify({ levels, cases, ...(alignment.length > 0 ? { alignment } : {}) }, null, 2)}\n`
        : formatReport(results, levels, cases),
    );
    return 0;
  } catch (e) {
    process.stderr.write(`eval-score: ${(e as Error).message.split("\n")[0]}\n`);
    return 2;
  }
}

process.exitCode = await main();
