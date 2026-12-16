import { parseArgs } from "node:util";
import { projectRoot } from "../core/context.ts";
import { FindingError, findingById, findReview, placeOf } from "../core/review/finding.ts";
import { fileOnDisk } from "../core/review/source.ts";
import { GitMissingError, gitTry } from "../core/target/git.ts";

function fail(message: string): number {
  process.stderr.write(`finding: ${message}\n`);
  return 2;
}

const OPTIONS = {
  project: { type: "string" },
  id: { type: "string" },
  review: { type: "string" },
} as const;

async function main(): Promise<number> {
  let values: ReturnType<typeof parseArgs<{ options: typeof OPTIONS }>>["values"];
  try {
    values = parseArgs({ options: OPTIONS, allowPositionals: false }).values;
  } catch (e) {
    return fail((e as Error).message.split("\n")[0] as string);
  }
  const root = await projectRoot(process.cwd(), values.project);
  if (root === null) return fail(`--project is not a directory: ${values.project}`);

  try {
    const found = await findReview(root, values.review);
    const { file, review } = found;
    const current = await gitTry(root, ["symbolic-ref", "--short", "-q", "HEAD"]);
    const head = {
      review: {
        file,
        createdAt: review.createdAt,
        level: review.level,
        label: review.target.label,
      },
      branch: { reviewed: review.target.branch, current: current?.trim() ?? null },
    };
    let body: object;
    if (values.id === undefined) {
      if (review.findings.length === 0) return fail(`${file} has no findings`);
      body = {
        findings: review.findings.map((f) => ({
          id: f.id,
          severity: f.severity,
          file: f.location.file,
          title: f.title,
        })),
      };
    } else {
      const finding = findingById(found, values.id);
      const text = await fileOnDisk(root, finding.location.file);
      body = { finding, place: placeOf(finding, text) };
    }
    process.stdout.write(`${JSON.stringify({ ...head, ...body })}\n`);
    return 0;
  } catch (e) {
    if (e instanceof FindingError || e instanceof GitMissingError) return fail(e.message);
    throw e;
  }
}

process.exitCode = await main();
