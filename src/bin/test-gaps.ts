import { readFile, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ConfigReadError } from "../core/config/load.ts";
import { loadContext, projectRoot } from "../core/context.ts";
import { draftFile } from "../core/output/draft-file.ts";
import { ensureTars, OutputError, writeOutput } from "../core/output/store.ts";
import type { DraftProblem } from "../core/review/check.ts";
import { formatProblems } from "../core/review/errors.ts";
import { reviewScope } from "../core/review/scope.ts";
import { gitSource } from "../core/review/source.ts";
import { ProfileError } from "../core/stacks/profiles.ts";
import { GitError, GitMissingError } from "../core/target/git.ts";
import { TARGET_ARG_OPTIONS, targetOptions } from "../core/target/options.ts";
import { resolveTarget, TargetError } from "../core/target/resolve.ts";
import { checkTestGapsDraft } from "../core/test-gaps/check.ts";
import { buildTestGaps, type TestGapsDraft } from "../core/test-gaps/draft.ts";
import { renderTestGapsChat } from "../core/test-gaps/render/chat.ts";
import { renderTestGapsMarkdown } from "../core/test-gaps/render/markdown.ts";
import { validateTestGaps, validateTestGapsDraft } from "../core/test-gaps/validate.ts";

declare const TARS_VERSION: string;

const OPTIONS = { ...TARGET_ARG_OPTIONS, draft: { type: "string" } } as const;

function fail(message: string, code: number): number {
  process.stderr.write(`test-gaps: ${message}\n`);
  return code;
}

async function main(): Promise<number> {
  let values: ReturnType<typeof parseArgs<{ options: typeof OPTIONS }>>["values"];
  try {
    values = parseArgs({ options: OPTIONS, allowPositionals: false }).values;
  } catch (e) {
    return fail((e as Error).message.split("\n")[0] as string, 2);
  }
  if (values.draft === undefined) return fail("--draft is required", 2);
  const chosen = targetOptions(values);
  if ("error" in chosen) return fail(chosen.error, 2);

  const cwd = process.cwd();
  const root = await projectRoot(cwd, values.project);
  if (root === null) return fail(`--project is not a directory: ${values.project}`, 2);

  try {
    const ctx = await loadContext({
      root,
      cwd,
      home: homedir(),
      env: process.env,
      profilesDir: fileURLToPath(new URL("../profiles/", import.meta.url)),
    });
    if (!ctx.ok) return fail("invalid config; /tars shows the problems", 2);

    // Before the target is resolved, so the draft under .tars/ is ignored by git and is not
    // part of a worktree target.
    const { gitignoreCreated } = await ensureTars(root);

    const found = await draftFile(root, values.draft);
    if ("error" in found) return fail(found.error, 2);
    const real = found.real;

    const target = await resolveTarget({ root, ...chosen });
    if (target.files.length === 0) return fail(`the target has no changes: ${target.label}`, 2);

    const text = await readFile(real, "utf8").catch((e: Error) => e);
    if (text instanceof Error) return fail(`cannot read ${values.draft}: ${text.message}`, 2);

    const scope = reviewScope(target.files, ctx.config.review.ignore).notReviewed;
    let problems: DraftProblem[];
    let draft: TestGapsDraft | undefined;
    try {
      const json: unknown = JSON.parse(text);
      problems = validateTestGapsDraft(json);
      if (problems.length === 0) {
        draft = json as TestGapsDraft;
        problems = await checkTestGapsDraft(draft, target, scope, gitSource(target));
      }
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
      problems = [{ path: "", message: `not valid JSON: ${e.message}` }];
    }
    if (problems.length > 0 || draft === undefined) {
      process.stderr.write(formatProblems(problems, values.draft, "test-gaps"));
      return 1;
    }

    const report = buildTestGaps({
      draft,
      target,
      scope,
      context: {
        stacks: ctx.stacks.stacks.map((s) => s.name),
        layers: ctx.layers,
        warnings: ctx.warnings,
      },
      version: TARS_VERSION,
      now: new Date(),
    });
    const bug = validateTestGaps(report)[0];
    if (bug) return fail(`internal error: ${bug.path}: ${bug.message}`, 2);

    const written = await writeOutput({
      root,
      type: "test-gaps",
      label: target.label,
      files: [
        { ext: "json", content: `${JSON.stringify(report, null, 2)}\n` },
        { ext: "md", content: renderTestGapsMarkdown(report) },
      ],
    });
    await unlink(real);
    const out = {
      base: written.base,
      files: written.files,
      counts: report.summary.counts,
      notReviewed: report.coverage.notReviewed.length,
      gitignoreCreated,
      chat: renderTestGapsChat(report, `${written.base}.md`),
    };
    process.stdout.write(`${JSON.stringify(out)}\n`);
    return 0;
  } catch (e) {
    if (e instanceof GitMissingError) return fail(e.message, 2);
    if (e instanceof TargetError || e instanceof GitError) return fail(`target: ${e.message}`, 2);
    if (e instanceof ConfigReadError || e instanceof ProfileError || e instanceof OutputError) {
      return fail(e.message, 2);
    }
    throw e;
  }
}

process.exitCode = await main();
