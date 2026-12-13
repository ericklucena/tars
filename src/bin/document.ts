import { readFile, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ConfigReadError } from "../core/config/load.ts";
import { loadContext, projectRoot } from "../core/context.ts";
import { checkDocument } from "../core/document/check.ts";
import {
  buildDocumentFile,
  type DocumentDraft,
  type DocumentFile,
} from "../core/document/draft.ts";
import {
  fitsInChat,
  renderBrainstormChat,
  renderExplanationChat,
  renderOnboardingChat,
} from "../core/document/render/chat.ts";
import {
  renderBrainstormMarkdown,
  renderExplanationMarkdown,
  renderOnboardingMarkdown,
} from "../core/document/render/markdown.ts";
import { checkDocumentSources } from "../core/document/sources.ts";
import type { DocumentKind } from "../core/document/types.ts";
import { validateDocumentDraft, validateDocumentFile } from "../core/document/validate.ts";
import { draftFile } from "../core/output/draft-file.ts";
import { ensureTars, OutputError, type OutputType, writeOutput } from "../core/output/store.ts";
import type { DraftProblem } from "../core/review/check.ts";
import { formatProblems } from "../core/review/errors.ts";
import { ProfileError } from "../core/stacks/profiles.ts";

declare const TARS_VERSION: string;

const OPTIONS = {
  project: { type: "string" },
  draft: { type: "string" },
  save: { type: "boolean" },
} as const;

/** The output folder of each kind of document. */
const OUTPUT: Record<DocumentKind, OutputType> = {
  explanation: "explain",
  onboarding: "onboarding",
  brainstorm: "brainstorm",
};

function fail(message: string, code: number): number {
  process.stderr.write(`document: ${message}\n`);
  return code;
}

/** The checks that need a valid document; paths gain the `document.` of the draft. */
async function checks(draft: DocumentDraft, root: string): Promise<DraftProblem[]> {
  const found = [
    ...checkDocument(draft.document),
    ...(await checkDocumentSources(draft.document, root)),
  ];
  return found.map((p) => ({ path: `document.${p.path}`, message: p.message }));
}

/** The chat block of a document; `saved` is null only for a brainstorm that was not saved. */
function chat(file: DocumentFile, saved: string | null): string {
  switch (file.document.kind) {
    case "explanation":
      return renderExplanationChat(file, saved as string);
    case "onboarding":
      return renderOnboardingChat(file, saved as string);
    case "brainstorm":
      return renderBrainstormChat(file, saved);
  }
}

/** The Markdown file of a saved document. */
function markdown(file: DocumentFile): string {
  switch (file.document.kind) {
    case "explanation":
      return renderExplanationMarkdown(file);
    case "onboarding":
      return renderOnboardingMarkdown(file);
    case "brainstorm":
      return renderBrainstormMarkdown(file);
  }
}

async function main(): Promise<number> {
  let values: ReturnType<typeof parseArgs<{ options: typeof OPTIONS }>>["values"];
  try {
    values = parseArgs({ options: OPTIONS, allowPositionals: false }).values;
  } catch (e) {
    return fail((e as Error).message.split("\n")[0] as string, 2);
  }
  if (values.draft === undefined) return fail("--draft is required", 2);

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

    const { gitignoreCreated } = await ensureTars(root);

    const found = await draftFile(root, values.draft);
    if ("error" in found) return fail(found.error, 2);
    const real = found.real;

    const text = await readFile(real, "utf8").catch((e: Error) => e);
    if (text instanceof Error) return fail(`cannot read ${values.draft}: ${text.message}`, 2);

    let problems: DraftProblem[];
    let draft: DocumentDraft | undefined;
    try {
      const json: unknown = JSON.parse(text);
      problems = validateDocumentDraft(json);
      if (problems.length === 0) {
        draft = json as DocumentDraft;
        problems = await checks(draft, root);
      }
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
      problems = [{ path: "", message: `not valid JSON: ${e.message}` }];
    }
    if (problems.length > 0 || draft === undefined) {
      process.stderr.write(formatProblems(problems, values.draft, "document"));
      return 1;
    }

    const file = buildDocumentFile({
      draft,
      warnings: ctx.warnings,
      version: TARS_VERSION,
      now: new Date(),
    });
    const bug = validateDocumentFile(file)[0];
    if (bug) return fail(`internal error: ${bug.path}: ${bug.message}`, 2);

    // A brainstorm short enough for chat is shown and not saved, unless the user asked to keep it.
    const keep = values.save === true || file.document.kind !== "brainstorm" || !fitsInChat(file);
    const written = keep
      ? await writeOutput({
          root,
          type: OUTPUT[file.document.kind],
          label: file.subject,
          files: [
            { ext: "json", content: `${JSON.stringify(file, null, 2)}\n` },
            { ext: "md", content: markdown(file) },
          ],
        })
      : null;
    await unlink(real);
    const out = {
      base: written?.base ?? null,
      files: written?.files ?? [],
      kind: file.document.kind,
      saved: written !== null,
      gitignoreCreated,
      chat: chat(file, written === null ? null : `${written.base}.md`),
    };
    process.stdout.write(`${JSON.stringify(out)}\n`);
    return 0;
  } catch (e) {
    if (e instanceof ConfigReadError || e instanceof ProfileError || e instanceof OutputError) {
      return fail(e.message, 2);
    }
    throw e;
  }
}

process.exitCode = await main();
