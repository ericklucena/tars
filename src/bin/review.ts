import { readFile, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { ConfigReadError } from "../core/config/load.ts";
import { loadContext, projectRoot } from "../core/context.ts";
import { draftFile, ticketFile } from "../core/output/draft-file.ts";
import { openFile } from "../core/output/open.ts";
import { ensureTars, OutputError, writeOutput } from "../core/output/store.ts";
import { checkDraft, type DraftProblem } from "../core/review/check.ts";
import { buildReview, type Draft } from "../core/review/draft.ts";
import { formatProblems } from "../core/review/errors.ts";
import { withOriginals } from "../core/review/original.ts";
import { renderChat } from "../core/review/render/chat.ts";
import { renderHtml } from "../core/review/render/html.ts";
import { renderMarkdown } from "../core/review/render/markdown.ts";
import { reviewScope } from "../core/review/scope.ts";
import { gitSource } from "../core/review/source.ts";
import { removeSpecialistFiles } from "../core/review/specialists.ts";
import { validateDraft, validateReview } from "../core/review/validate.ts";
import { ProfileError } from "../core/stacks/profiles.ts";
import { GitError, GitMissingError } from "../core/target/git.ts";
import { TARGET_ARG_OPTIONS, targetOptions } from "../core/target/options.ts";
import { resolveTarget, TargetError } from "../core/target/resolve.ts";
import type { TicketRecord } from "../core/tickets/types.ts";
import { validateTicketRecord } from "../core/tickets/validate.ts";

declare const TARS_VERSION: string;

function fail(message: string, code: number): number {
  process.stderr.write(`review: ${message}\n`);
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

    let ticket: { key: string; url: string | null; summary: string } | undefined;
    if (values.ticket !== undefined) {
      const given = await ticketFile(root, values.ticket);
      if ("error" in given) return fail(`--ticket: ${given.error}`, 2);
      const record = await readTicketRecord(given.real, values.ticket);
      if (typeof record === "string") return fail(`--ticket: ${record}`, 2);
      ticket = { key: record.key, url: record.url, summary: record.summary };
    }

    const target = await resolveTarget({ root, ...chosen });
    const scope = reviewScope(target.files, ctx.config.review.ignore).notReviewed;

    const text = await readFile(real, "utf8").catch((e: Error) => e);
    if (text instanceof Error) return fail(`cannot read ${values.draft}: ${text.message}`, 2);
    let problems: DraftProblem[];
    let draft: Draft | undefined;
    const source = gitSource(target);
    try {
      const json: unknown = JSON.parse(text);
      problems = validateDraft(json);
      if (problems.length === 0) {
        draft = json as Draft;
        problems = await checkDraft(
          draft,
          target,
          ctx.layers,
          ctx.stacks.stacks.map((s) => s.name),
          scope,
          source,
        );
      }
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
      problems = [{ path: "", message: `not valid JSON: ${e.message}` }];
    }
    if (problems.length > 0 || draft === undefined) {
      process.stderr.write(formatProblems(problems, values.draft));
      return 1;
    }
    if ((draft.ticketAlignment?.status === "checked") !== (ticket !== undefined)) {
      return fail("--ticket and a checked ticketAlignment go together", 2);
    }

    draft = { ...draft, findings: await withOriginals(draft.findings, source) };
    const review = buildReview({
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
      ticket,
    });
    const bug = validateReview(review)[0];
    if (bug) return fail(`internal error: ${bug.path}: ${bug.message}`, 2);

    // gitlab is never rendered here (posting needs a preview first).
    const { renderers } = ctx.config.review;
    const hasMd = renderers.includes("md");
    const files = [{ ext: "json", content: `${JSON.stringify(review, null, 2)}\n` }];
    if (hasMd) files.push({ ext: "md", content: renderMarkdown(review) });
    if (renderers.includes("html")) files.push({ ext: "html", content: renderHtml(review) });
    const written = await writeOutput({ root, type: "reviews", label: target.label, files });
    await unlink(real);
    const leftover =
      review.level === "deep"
        ? await removeSpecialistFiles(resolve(root, ".tars/drafts")).catch(() => [])
        : [];
    const htmlFile = written.files.find((f) => f.endsWith(".html"));
    const html = htmlFile === undefined ? undefined : pathToFileURL(htmlFile).href;
    const { open } = ctx.config.review;
    const toOpen = open === "none" ? undefined : written.files.find((f) => f.endsWith(`.${open}`));
    const opening =
      open === "none"
        ? {}
        : toOpen === undefined
          ? {
              openWarning: `review.open is ${open}, but ${open} is not in review.renderers; nothing opened.`,
            }
          : (await openFile(toOpen))
            ? { opened: toOpen }
            : { openWarning: `Could not open ${toOpen}; open it by hand.` };
    const out = {
      base: written.base,
      files: written.files,
      level: review.level,
      counts: review.summary.counts,
      dropped: review.verification.dropped,
      notReviewed: review.coverage.notReviewed.length,
      gitignoreCreated,
      ...(leftover.length > 0 ? { leftover } : {}),
      ...(html === undefined ? {} : { html }),
      ...opening,
      ...(renderers.includes("chat")
        ? { chat: renderChat(review, `${written.base}.${hasMd ? "md" : "json"}`, html) }
        : {}),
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

const OPTIONS = {
  ...TARGET_ARG_OPTIONS,
  draft: { type: "string" },
  ticket: { type: "string" },
} as const;

/** The saved ticket record, or the problem as text. */
async function readTicketRecord(real: string, given: string): Promise<TicketRecord | string> {
  let value: unknown;
  try {
    value = JSON.parse(await readFile(real, "utf8"));
  } catch (e) {
    return `cannot read ${given}: ${(e as Error).message}`;
  }
  const bad = validateTicketRecord(value)[0];
  return bad === undefined ? (value as TicketRecord) : `${given}: ${bad.path} ${bad.message}`;
}

process.exitCode = await main();
