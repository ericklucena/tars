import { readFile, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ConfigReadError } from "../core/config/load.ts";
import { loadContext, projectRoot } from "../core/context.ts";
import { checkMrDraft } from "../core/mr/check.ts";
import { buildMr, type MrDraft } from "../core/mr/draft.ts";
import { renderMrChat } from "../core/mr/render/chat.ts";
import { renderMrMarkdown } from "../core/mr/render/markdown.ts";
import { checkMrSources } from "../core/mr/sources.ts";
import { buildTitle } from "../core/mr/title.ts";
import { validateMr, validateMrDraft } from "../core/mr/validate.ts";
import { draftFile, ticketFile } from "../core/output/draft-file.ts";
import { ensureTars, OutputError, writeOutput } from "../core/output/store.ts";
import type { DraftProblem } from "../core/review/check.ts";
import { formatProblems } from "../core/review/errors.ts";
import { latestReview } from "../core/review/latest.ts";
import { ProfileError } from "../core/stacks/profiles.ts";
import { GitError, GitMissingError } from "../core/target/git.ts";
import { TARGET_ARG_OPTIONS, targetOptions } from "../core/target/options.ts";
import { resolveTarget, TargetError } from "../core/target/resolve.ts";
import { ticketOf } from "../core/ticket.ts";
import { readTicketRecord } from "../core/tickets/file.ts";

declare const TARS_VERSION: string;

const OPTIONS = {
  ...TARGET_ARG_OPTIONS,
  draft: { type: "string" },
  ticket: { type: "string" },
} as const;

function fail(message: string, code: number): number {
  process.stderr.write(`mr: ${message}\n`);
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

    const ticket = ticketOf(target, ctx.config.tracker);
    let ticketSummary: string | null = null;
    if (values.ticket !== undefined) {
      const given = await ticketFile(root, values.ticket);
      if ("error" in given) return fail(`--ticket: ${given.error}`, 2);
      const record = await readTicketRecord(given.real, values.ticket);
      if (typeof record === "string") return fail(`--ticket: ${record}`, 2);
      if (ticket?.key !== record.key) {
        return fail(
          `--ticket: the record is for ${record.key}, the change's ticket is ${ticket?.key ?? "none"}`,
          2,
        );
      }
      ticketSummary = record.summary === "" ? null : record.summary;
    }
    let problems: DraftProblem[];
    let draft: MrDraft | undefined;
    try {
      const json: unknown = JSON.parse(text);
      problems = validateMrDraft(json);
      if (problems.length === 0) {
        draft = json as MrDraft;
        const title = buildTitle(ctx.config.mr.titleFormat, {
          key: ticket?.key ?? null,
          ...draft.title,
        });
        problems = checkMrDraft(draft, target, title);
        if (problems.length === 0) problems = await checkMrSources(draft, target, root);
      }
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
      problems = [{ path: "", message: `not valid JSON: ${e.message}` }];
    }
    if (problems.length > 0 || draft === undefined) {
      process.stderr.write(formatProblems(problems, values.draft, "mr"));
      return 1;
    }

    const mr = buildMr({
      draft,
      target,
      ticket,
      ticketSummary,
      review: await latestReview(root, target),
      titleFormat: ctx.config.mr.titleFormat,
      ignore: ctx.config.review.ignore,
      version: TARS_VERSION,
      now: new Date(),
    });
    const bug = validateMr(mr)[0];
    if (bug) return fail(`internal error: ${bug.path}: ${bug.message}`, 2);

    const written = await writeOutput({
      root,
      type: "mr",
      label: target.label,
      files: [
        { ext: "json", content: `${JSON.stringify(mr, null, 2)}\n` },
        { ext: "md", content: renderMrMarkdown(mr) },
      ],
    });
    await unlink(real);
    const out = {
      base: written.base,
      files: written.files,
      title: mr.title.text,
      gitignoreCreated,
      chat: renderMrChat(mr, `${written.base}.md`),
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
