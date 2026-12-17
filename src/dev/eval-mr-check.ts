// Checks saved MR descriptions against the cases in evals/mr-cases
// (testing.md § MR description evaluation).
import { parseArgs } from "node:util";
import { checkMrResults, formatMrReport, totals } from "./eval/mr-check.ts";
import { UsageError } from "./eval/results.ts";

async function main(): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      options: { cases: { type: "string", default: "evals/mr-cases" }, json: { type: "boolean" } },
      allowPositionals: true,
    });
    const [results, ...extra] = positionals;
    if (results === undefined || extra.length > 0) {
      throw new UsageError("usage: eval-mr-check <results> [--cases <dir>] [--json]");
    }
    const cases = await checkMrResults(results, values.cases);
    if (values.json) {
      const body = {
        ...totals(cases),
        cases: cases.map((c) => ({
          repo: c.repo,
          case: c.case,
          runs: c.runs.map((r) => ({
            file: r.file,
            failed: r.failed,
            after: r.after,
            reason: r.reason,
          })),
        })),
      };
      process.stdout.write(`${JSON.stringify(body, null, 2)}\n`);
    } else {
      process.stdout.write(formatMrReport(results, cases));
    }
    return 0;
  } catch (e) {
    process.stderr.write(`eval-mr-check: ${(e as Error).message.split("\n")[0]}\n`);
    return 2;
  }
}

process.exitCode = await main();
