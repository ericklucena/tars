import { readFile, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ConfigReadError } from "../core/config/load.ts";
import { loadContext, projectRoot } from "../core/context.ts";
import { checkDiagram } from "../core/diagram/check.ts";
import { buildDiagramFile, type DiagramDraft } from "../core/diagram/draft.ts";
import { renderDiagramChat } from "../core/diagram/render/chat.ts";
import { renderDiagramMarkdown } from "../core/diagram/render/markdown.ts";
import { renderMermaid } from "../core/diagram/render/mermaid.ts";
import { checkDiagramSources } from "../core/diagram/sources.ts";
import { validateDiagramDraft, validateDiagramFile } from "../core/diagram/validate.ts";
import { draftFile } from "../core/output/draft-file.ts";
import { ensureTars, OutputError, writeOutput } from "../core/output/store.ts";
import type { DraftProblem } from "../core/review/check.ts";
import { formatProblems } from "../core/review/errors.ts";
import { ProfileError } from "../core/stacks/profiles.ts";

declare const TARS_VERSION: string;

const OPTIONS = { project: { type: "string" }, draft: { type: "string" } } as const;

function fail(message: string, code: number): number {
  process.stderr.write(`diagram: ${message}\n`);
  return code;
}

/** The checks that need the diagram's kind to be valid; paths gain the `diagram.` of the draft. */
async function checks(draft: DiagramDraft, root: string): Promise<DraftProblem[]> {
  const found = [
    ...checkDiagram(draft.diagram),
    ...(await checkDiagramSources(draft.diagram, root)),
  ];
  return found.map((p) => ({
    path: p.path === "" ? "diagram" : `diagram.${p.path}`,
    message: p.message,
  }));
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
    let draft: DiagramDraft | undefined;
    try {
      const json: unknown = JSON.parse(text);
      problems = validateDiagramDraft(json);
      if (problems.length === 0) {
        draft = json as DiagramDraft;
        problems = await checks(draft, root);
      }
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
      problems = [{ path: "", message: `not valid JSON: ${e.message}` }];
    }
    if (problems.length > 0 || draft === undefined) {
      process.stderr.write(formatProblems(problems, values.draft, "diagram"));
      return 1;
    }

    const file = buildDiagramFile({
      draft,
      warnings: ctx.warnings,
      version: TARS_VERSION,
      now: new Date(),
    });
    const bug = validateDiagramFile(file)[0];
    if (bug) return fail(`internal error: ${bug.path}: ${bug.message}`, 2);

    const written = await writeOutput({
      root,
      type: "diagrams",
      label: file.subject,
      files: [
        { ext: "json", content: `${JSON.stringify(file, null, 2)}\n` },
        { ext: "md", content: renderDiagramMarkdown(file) },
        { ext: "mmd", content: renderMermaid(file.diagram) },
      ],
    });
    await unlink(real);
    const out = {
      base: written.base,
      files: written.files,
      kind: file.diagram.kind,
      gitignoreCreated,
      chat: renderDiagramChat(file, `${written.base}.md`),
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
