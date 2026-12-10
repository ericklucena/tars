import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { checkMarketplace } from "./docs/extension.ts";
import { readMarkdown } from "./docs/markdown.ts";
import {
  type AnchorCache,
  checkAgentIndex,
  checkLinks,
  type DocsFs,
  formatProblem,
  type Problem,
  sortProblems,
} from "./docs/rules.ts";

const AGENT_INDEX = "docs/agent-index.md";

function listDocs(root: string): string[] {
  const files = ["README.md", "AGENTS.md"].filter((f) => existsSync(join(root, f)));
  const inDocs = readdirSync(join(root, "docs"), { recursive: true, encoding: "utf8" })
    .map((f) => f.split("\\").join("/"))
    .filter((f) => f.endsWith(".md") && f !== "plan-history.md")
    .map((f) => `docs/${f}`);
  return [...files, ...inDocs].sort();
}

function topLevelFolders(): string[] {
  const out = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    {
      encoding: "utf8",
    },
  );
  const folders = new Set<string>();
  for (const path of out.split("\0")) {
    const slash = path.indexOf("/");
    if (slash > 0) folders.add(path.slice(0, slash));
  }
  return [...folders].sort();
}

function main(): number {
  const root = process.cwd();
  const fs: DocsFs = {
    exists: (path) => existsSync(join(root, path)),
    read: (path) => {
      try {
        return statSync(join(root, path)).isFile()
          ? readFileSync(join(root, path), "utf8")
          : undefined;
      } catch {
        return undefined;
      }
    },
    list: (path) => {
      try {
        return readdirSync(join(root, path));
      } catch {
        return [];
      }
    },
  };

  const files = listDocs(root);
  const cache: AnchorCache = new Map();
  const problems: Problem[] = [];
  for (const file of files) {
    const facts = readMarkdown(readFileSync(join(root, file), "utf8"));
    problems.push(...checkLinks(file, facts, fs, cache));
    if (file === AGENT_INDEX) problems.push(...checkAgentIndex(file, facts, fs, topLevelFolders()));
  }

  const packageJson: { version: string } = JSON.parse(
    readFileSync(join(root, "package.json"), "utf8"),
  );
  const extension = checkMarketplace(fs, packageJson.version);
  problems.push(...extension.problems);
  const fileCount = files.length + extension.files;

  for (const problem of sortProblems(problems)) console.log(formatProblem(problem));
  if (problems.length === 0) {
    console.log(`check-docs: ${fileCount} files, no problems`);
    return 0;
  }
  console.log(`check-docs: ${problems.length} ${problems.length === 1 ? "problem" : "problems"}`);
  return 1;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(`check-docs: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}
