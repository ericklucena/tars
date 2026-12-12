// Checks saved test-gap reports against the cases in evals/gap-cases
// (testing.md § Test-gap evaluation).
import { parseArgs } from "node:util";
import { checkGapResults, formatGapReport, gapTotals } from "./eval/gap-check.ts";
import { UsageError } from "./eval/results.ts";

async function main(): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      options: { cases: { type: "string", default: "evals/gap-cases" }, json: { type: "boolean" } },
      allowPositionals: true,
    });
    const [results, ...extra] = positionals;
    if (results === undefined || extra.length > 0) {
      throw new UsageError("usage: eval-gap-check <results> [--cases <dir>] [--json]");
    }
    const cases = await checkGapResults(results, values.cases);
    if (values.json) {
      const body = {
        ...gapTotals(cases),
        cases: cases.map((c) => ({
          repo: c.repo,
          case: c.case,
          seeds: c.seeds.map((s) => ({ id: s.id, found: s.found, runs: c.runs.length })),
          runs: c.runs.map((r) => ({
            file: r.file,
            failed: r.failed,
            after: r.after,
            other: r.other,
          })),
        })),
      };
      process.stdout.write(`${JSON.stringify(body, null, 2)}\n`);
    } else {
      process.stdout.write(formatGapReport(results, cases));
    }
    return 0;
  } catch (e) {
    process.stderr.write(`eval-gap-check: ${(e as Error).message.split("\n")[0]}\n`);
    return 2;
  }
}

process.exitCode = await main();
