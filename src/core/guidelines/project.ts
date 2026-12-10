import { constants } from "node:fs";
import { access, readFile, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { listMarkdown, MAX_BYTES } from "./files.ts";
import { findImports, readPathsFrontMatter } from "./imports.ts";
import type { Source, SourceKind } from "./types.ts";

export const MAX_IMPORT_HOPS = 4;

function inside(base: string, path: string): boolean {
  const rel = relative(base, path);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

/** The project layer, in precedence order (see architecture.md § Guideline resolution). */
export async function projectSources(
  root: string,
  extra: string[],
): Promise<{ sources: Source[]; warnings: string[] }> {
  const realRoot = await realpath(root);
  const sources: Source[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  const idOf = (path: string) => relative(root, path).split("\\").join("/");

  /** Lists a file once, at its first place; returns it when newly listed. */
  async function add(path: string, kind: SourceKind): Promise<Source | null> {
    const id = idOf(path);
    const real = await realpath(path).catch(() => null);
    if (real === null) return null;
    if (!inside(realRoot, real)) {
      warnings.push(`${id}: outside the project, skipped`);
      return null;
    }
    if (seen.has(real)) return null;
    seen.add(real);
    try {
      await access(real, constants.R_OK);
    } catch (e) {
      warnings.push(`${id}: cannot read: ${(e as NodeJS.ErrnoException).code ?? "error"}`);
      return null;
    }
    const bytes = (await stat(real)).size;
    if (bytes > MAX_BYTES) {
      warnings.push(`${id}: skipped, larger than 256 KiB`);
      return null;
    }
    const source: Source = { layer: "project", id, path, bytes, kind };
    sources.push(source);
    return source;
  }

  const addIfFile = async (rel: string, kind: SourceKind): Promise<Source | null> => {
    const path = join(root, rel);
    return (await stat(path).catch(() => null))?.isFile() ? add(path, kind) : null;
  };
  const addAll = async (rel: string, recursive: boolean, kind: SourceKind): Promise<Source[]> => {
    const added: Source[] = [];
    for (const path of await listMarkdown(join(root, rel), recursive)) {
      const s = await add(path, kind);
      if (s) added.push(s);
    }
    return added;
  };

  // 1. .tars/guidelines
  await addAll(".tars/guidelines", true, "tars");

  // 2. guidelines.extra
  for (const p of extra) {
    const abs = resolve(root, p);
    if (isAbsolute(p) || !inside(root, abs)) {
      warnings.push(`guidelines.extra: outside the project: ${p}`);
      continue;
    }
    const info = await stat(abs).catch(() => null);
    if (!info) warnings.push(`guidelines.extra: not found: ${p}`);
    else if (info.isDirectory()) await addAll(p, true, "extra");
    else await add(abs, "extra");
  }

  // 3. Junie and AGENTS.md
  await addIfFile(".junie/AGENTS.md", "junie");
  await addIfFile("AGENTS.md", "agents");
  await addIfFile(".junie/playbook.md", "junie");
  await addAll(".junie/rules", false, "junie");
  await addIfFile(".junie/guidelines.md", "junie");
  await addAll(".junie/guidelines", false, "junie");

  // 4. Claude Code
  const claude: Source[] = [];
  for (const rel of ["CLAUDE.md", ".claude/CLAUDE.md", ".claude/AGENTS.md"]) {
    const s = await addIfFile(rel, "claude");
    if (s) claude.push(s);
  }
  const rules = await addAll(".claude/rules", true, "claude");
  claude.push(...rules);
  for (const rule of rules) {
    const paths = readPathsFrontMatter(await readFile(rule.path, "utf8").catch(() => ""));
    if (paths) rule.paths = paths;
  }

  // 5. `@` imports, breadth first, from the Claude files and from what they import
  const expanded = new Set<string>();
  let queue: { file: string; hop: number }[] = claude.map((s) => ({ file: s.path, hop: 0 }));
  while (queue.length > 0) {
    const next: typeof queue = [];
    for (const { file, hop } of queue) {
      const real = await realpath(file).catch(() => null);
      if (real === null || expanded.has(real)) continue;
      expanded.add(real);
      const text = await readFile(real, "utf8").catch(() => null);
      if (text === null) continue;
      for (const target of findImports(text)) {
        const where = idOf(file);
        if (hop >= MAX_IMPORT_HOPS) {
          warnings.push(`${where}: import deeper than ${MAX_IMPORT_HOPS} hops: ${target}`);
          continue;
        }
        const abs = resolve(dirname(file), target);
        if (target.startsWith("~") || isAbsolute(target) || !inside(root, abs)) {
          warnings.push(`${where}: import outside the project: ${target}`);
          continue;
        }
        if (!(await stat(abs).catch(() => null))?.isFile()) {
          warnings.push(`${where}: import not found: ${target}`);
          continue;
        }
        await add(abs, "import");
        next.push({ file: abs, hop: hop + 1 });
      }
    }
    queue = next;
  }

  // 6, 7
  await addIfFile("CONTRIBUTING.md", "contributing");
  await addIfFile("README.md", "readme");

  return { sources, warnings };
}
