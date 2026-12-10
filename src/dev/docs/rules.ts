import { posix } from "node:path";
import type { MarkdownFacts } from "./markdown.ts";
import { readMarkdown } from "./markdown.ts";
import { anchorsOf } from "./slug.ts";

export interface Problem {
  file: string;
  line: number;
  message: string;
}

/** Paths are relative to the repository root and `/`-separated. */
export interface DocsFs {
  exists(path: string): boolean;
  /** File content, or undefined for a folder or a missing file. */
  read(path: string): string | undefined;
  /** Entry names of a folder, empty when it is missing. */
  list(path: string): string[];
}

export interface AnchorSets {
  github: Set<string>;
  gitlab: Set<string>;
}

export type AnchorCache = Map<string, AnchorSets | undefined>;

function anchorSets(headings: string[]): AnchorSets {
  return { github: anchorsOf(headings, "github"), gitlab: anchorsOf(headings, "gitlab") };
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export function checkLinks(
  file: string,
  facts: MarkdownFacts,
  fs: DocsFs,
  cache: AnchorCache = new Map(),
): Problem[] {
  const problems: Problem[] = [];
  const report = (line: number, message: string) => problems.push({ file, line, message });
  const own = anchorSets(facts.headings.map((h) => h.text));

  for (const { text: target, line } of facts.links) {
    if (target === "" || target.startsWith("/") || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(target)) {
      continue;
    }
    const hash = target.indexOf("#");
    const pathPart = safeDecode(hash === -1 ? target : target.slice(0, hash));
    const anchor = safeDecode(hash === -1 ? "" : target.slice(hash + 1));

    let targetFile = file;
    if (pathPart !== "") {
      const resolved = posix.normalize(posix.join(posix.dirname(file), pathPart));
      if (resolved === ".." || resolved.startsWith("../")) {
        report(line, `link leaves the repository: ${target}`);
        continue;
      }
      targetFile = resolved.replace(/\/+$/, "") || ".";
      if (!fs.exists(targetFile)) {
        report(line, `link target not found: ${target}`);
        continue;
      }
    }
    if (anchor === "" || !targetFile.endsWith(".md")) continue;

    let sets: AnchorSets | undefined = own;
    if (targetFile !== file) {
      if (!cache.has(targetFile)) {
        const content = fs.read(targetFile);
        cache.set(
          targetFile,
          content === undefined
            ? undefined
            : anchorSets(readMarkdown(content).headings.map((h) => h.text)),
        );
      }
      sets = cache.get(targetFile);
    }
    if (!sets) continue;

    const inGithub = sets.github.has(anchor);
    const inGitlab = sets.gitlab.has(anchor);
    if (!inGithub && !inGitlab) report(line, `anchor not found: ${target}`);
    else if (inGithub !== inGitlab) {
      report(line, `anchor differs between GitHub and GitLab: ${target}`);
    }
  }
  return problems;
}

/** A code span that names a file or folder: no whitespace, no leading `/`, has `/` or `.`. */
export function isPathLike(span: string): boolean {
  return span !== "" && !/\s/.test(span) && !span.startsWith("/") && /[/.]/.test(span);
}

/** The part of a path that must exist: up to the last `/` before the first `*`. */
function existingPart(path: string): string {
  const star = path.indexOf("*");
  if (star === -1) return path.replace(/\/+$/, "");
  return path.slice(0, path.slice(0, star).lastIndexOf("/") + 1).replace(/\/+$/, "");
}

export function checkAgentIndex(
  file: string,
  facts: MarkdownFacts,
  fs: DocsFs,
  topLevelFolders: string[],
): Problem[] {
  const problems: Problem[] = [];
  const paths = facts.codeSpans.filter((s) => isPathLike(s.text));

  for (const { text, line } of paths) {
    const part = existingPart(text);
    if (part !== "" && !fs.exists(part))
      problems.push({ file, line, message: `path not found: ${text}` });
  }
  for (const folder of topLevelFolders) {
    const covered = paths.some((s) => s.text === folder || s.text.startsWith(`${folder}/`));
    if (!covered) {
      problems.push({
        file,
        line: 1,
        message: `top-level folder not in the agent index: ${folder}/`,
      });
    }
  }
  return problems;
}

export function formatProblem(p: Problem): string {
  return `${p.file}:${p.line}: ${p.message}`;
}

export function sortProblems(problems: Problem[]): Problem[] {
  return [...problems].sort((a, b) =>
    a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1,
  );
}
