import { posix } from "node:path";
import { parseRuleFile } from "../../core/guidelines/rules.ts";
import { readFrontMatter } from "./frontmatter.ts";
import type { DocsFs, Problem } from "./rules.ts";

export const MARKETPLACE = ".claude-plugin/marketplace.json";

export interface ExtensionReport {
  problems: Problem[];
  /** Files read, for the count in the success line. */
  files: number;
}

interface Ctx {
  fs: DocsFs;
  problems: Problem[];
  files: Set<string>;
}

function report(ctx: Ctx, file: string, line: number, message: string): void {
  ctx.problems.push({ file, line, message });
}

function load(ctx: Ctx, path: string): string | undefined {
  const content = ctx.fs.read(path);
  if (content !== undefined) ctx.files.add(path);
  return content;
}

function keyLine(source: string, key: string): number {
  const index = source.split("\n").findIndex((l) => l.includes(`"${key}"`));
  return index === -1 ? 1 : index + 1;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function readJson(
  ctx: Ctx,
  path: string,
): { source: string; data: Record<string, unknown> } | undefined {
  const source = load(ctx, path);
  if (source === undefined) {
    report(ctx, path, 1, "missing");
    return undefined;
  }
  try {
    const data: unknown = JSON.parse(source);
    if (isRecord(data)) return { source, data };
    report(ctx, path, 1, "invalid JSON: not an object");
  } catch (error) {
    report(ctx, path, 1, `invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  return undefined;
}

function requireKey(
  ctx: Ctx,
  path: string,
  source: string,
  data: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = text(data[key]);
  if (value === undefined) report(ctx, path, keyLine(source, key), `missing key: ${key}`);
  return value;
}

function requireOwner(
  ctx: Ctx,
  path: string,
  source: string,
  data: Record<string, unknown>,
  key: string,
): void {
  const holder = data[key];
  if (!isRecord(holder) || text(holder.name) === undefined) {
    report(ctx, path, keyLine(source, key), `missing key: ${key}.name`);
  }
}

export function checkMarketplace(fs: DocsFs, packageVersion: string): ExtensionReport {
  const ctx: Ctx = { fs, problems: [], files: new Set() };
  for (const path of [".junie-extension", "extension.json"]) {
    if (fs.exists(path)) report(ctx, path, 1, "must not exist (TARS uses .claude-plugin/ only)");
  }
  const manifest = readJson(ctx, MARKETPLACE);
  if (manifest) {
    const { source, data } = manifest;
    requireKey(ctx, MARKETPLACE, source, data, "name");
    requireOwner(ctx, MARKETPLACE, source, data, "owner");
    if (!Array.isArray(data.plugins)) {
      report(ctx, MARKETPLACE, keyLine(source, "plugins"), "missing key: plugins");
    } else {
      data.plugins.forEach((entry: unknown, index: number) => {
        checkEntry(ctx, source, entry, index, packageVersion);
      });
    }
  }
  return { problems: ctx.problems, files: ctx.files.size };
}

function checkEntry(
  ctx: Ctx,
  source: string,
  entry: unknown,
  index: number,
  packageVersion: string,
): void {
  const line = keyLine(source, "plugins");
  const where = `plugins[${index}]`;
  const name = isRecord(entry) ? text(entry.name) : undefined;
  const src = isRecord(entry) ? text(entry.source) : undefined;
  if (name === undefined) report(ctx, MARKETPLACE, line, `${where}: missing key: name`);
  if (src === undefined) report(ctx, MARKETPLACE, line, `${where}: missing key: source`);
  if (name === undefined || src === undefined) return;

  const root = posix.normalize(src);
  if (!src.startsWith("./") || root === ".." || root.startsWith("../") || src.includes("..")) {
    report(
      ctx,
      MARKETPLACE,
      line,
      `${where}: source must start with ./ and stay inside the repository: ${src}`,
    );
    return;
  }
  const folder = root.replace(/\/+$/, "");
  if (folder === "." || !ctx.fs.exists(folder)) {
    report(ctx, MARKETPLACE, line, `${where}: plugin folder not found: ${src}`);
    return;
  }
  checkPlugin(ctx, folder, name, packageVersion);
}

function checkPlugin(ctx: Ctx, root: string, entryName: string, packageVersion: string): void {
  const path = `${root}/.claude-plugin/plugin.json`;
  const manifest = readJson(ctx, path);
  if (manifest) {
    const { source, data } = manifest;
    const name = requireKey(ctx, path, source, data, "name");
    const version = requireKey(ctx, path, source, data, "version");
    requireKey(ctx, path, source, data, "description");
    requireOwner(ctx, path, source, data, "author");
    if (name !== undefined && name !== entryName) {
      report(
        ctx,
        path,
        keyLine(source, "name"),
        `name differs from marketplace entry: ${name} vs ${entryName}`,
      );
    }
    if (version !== undefined && version !== packageVersion) {
      report(
        ctx,
        path,
        keyLine(source, "version"),
        `version differs from package.json: ${version} vs ${packageVersion}`,
      );
    }
  }
  for (const junie of [".junie-extension", "extension.json"]) {
    if (ctx.fs.exists(`${root}/${junie}`)) {
      report(ctx, `${root}/${junie}`, 1, "must not exist (TARS uses .claude-plugin/ only)");
    }
  }
  if (ctx.fs.exists(`${root}/bin`)) report(ctx, `${root}/bin`, 1, "bin/ not allowed");
  checkComponents(ctx, root);
  checkProfiles(ctx, root);
}

type Kind = "command" | "skill" | "agent";

const PLACEHOLDER = /\$(?!\{CLAUDE_)[A-Za-z_{]\w*\}?/g;
const CLAUDE_VARIABLE = /\$\{CLAUDE_\w*\}?/g;
const TARS_NAME = /\btars(?:-[a-z0-9]+)+\b/g;
const SCRIPT_PATH = /\.\.\/\.\.\/scripts\/([\w.-]+)/g;

interface Component {
  kind: Kind;
  path: string;
  body: string[];
  bodyStart: number;
}

function checkComponents(ctx: Ctx, root: string): void {
  const names = new Map<string, string>();
  const components: Component[] = [];
  const skillNames = new Set<string>();

  const open = (kind: Kind, path: string, expected: string): Component | undefined => {
    const source = load(ctx, path);
    if (source === undefined) {
      report(ctx, path, 1, "not found");
      return undefined;
    }
    const result = readFrontMatter(source);
    if (!result.ok) {
      report(ctx, path, result.line, result.message);
      return undefined;
    }
    const { values, lines, bodyStart } = result.fm;
    const need = (key: string): string | undefined => {
      const value = values.get(key);
      if (typeof value === "string" && value.trim() !== "") return value;
      report(ctx, path, lines.get(key) ?? 1, `missing key: ${key}`);
      return undefined;
    };
    let name = expected;
    if (kind === "command") {
      need("description");
      const arg = values.get("allowPromptArgument");
      if (arg === undefined) report(ctx, path, 1, "missing key: allowPromptArgument");
      else if (arg !== true) {
        report(
          ctx,
          path,
          lines.get("allowPromptArgument") ?? 1,
          "allowPromptArgument must be true",
        );
      }
    } else {
      const declared = need("name");
      need("description");
      if (declared !== undefined) {
        name = declared;
        if (declared !== expected) {
          report(
            ctx,
            path,
            lines.get("name") ?? 1,
            `name differs from ${kind === "skill" ? "folder" : "file name"}: ${declared} vs ${expected}`,
          );
        }
      }
    }
    const nameLine = lines.get("name") ?? 1;
    if (name !== "tars" && !name.startsWith("tars-")) {
      report(ctx, path, nameLine, `name must be tars or start with tars-: ${name}`);
    }
    const first = names.get(name);
    if (first !== undefined) report(ctx, path, nameLine, `name already used by ${first}: ${name}`);
    else names.set(name, path);
    if (kind !== "command") skillNames.add(name);
    return { kind, path, body: source.split(/\r?\n/).slice(bodyStart - 1), bodyStart };
  };

  const entries = (folder: string): string[] => ctx.fs.list(`${root}/${folder}`).sort();
  for (const file of entries("commands").filter((f) => f.endsWith(".md"))) {
    const c = open("command", `${root}/commands/${file}`, file.slice(0, -3));
    if (c) components.push(c);
  }
  for (const folder of entries("skills")) {
    const c = open("skill", `${root}/skills/${folder}/SKILL.md`, folder);
    if (c) components.push(c);
  }
  for (const file of entries("agents").filter((f) => f.endsWith(".md"))) {
    const c = open("agent", `${root}/agents/${file}`, file.slice(0, -3));
    if (c) components.push(c);
  }

  for (const { kind, path, body, bodyStart } of components) {
    body.forEach((text, i) => {
      const line = bodyStart + i;
      for (const m of text.matchAll(CLAUDE_VARIABLE)) {
        report(ctx, path, line, `CLAUDE variable not allowed: ${m[0]}`);
      }
      if (kind === "command") {
        for (const m of text.matchAll(PLACEHOLDER)) {
          report(ctx, path, line, `command placeholder not allowed: ${m[0]}`);
        }
        for (const m of text.matchAll(TARS_NAME)) {
          if (!skillNames.has(m[0])) {
            report(ctx, path, line, `unknown skill or subagent: ${m[0]}`);
          }
        }
      }
      if (kind === "skill") {
        for (const m of text.matchAll(SCRIPT_PATH)) {
          if (!ctx.fs.exists(`${root}/scripts/${m[1]}`)) {
            report(ctx, path, line, `script not found: ${m[0]}`);
          }
        }
      }
    });
  }
}

const RULE_FILE = /^[a-z0-9]+(-[a-z0-9]+)*\.md$/;

function nestedMarkdown(ctx: Ctx, dir: string): string[] {
  const out: string[] = [];
  for (const name of ctx.fs.list(dir).sort()) {
    const path = `${dir}/${name}`;
    if (ctx.fs.read(path) === undefined) out.push(...nestedMarkdown(ctx, path));
    else if (name.endsWith(".md")) out.push(path);
  }
  return out;
}

/** Rule files of every profile folder: top-level `.md` files in the rule format. */
function checkProfiles(ctx: Ctx, root: string): void {
  const base = `${root}/profiles`;
  for (const folder of ctx.fs.list(base).sort()) {
    const dir = `${base}/${folder}`;
    for (const name of ctx.fs.list(dir).sort()) {
      const path = `${dir}/${name}`;
      if (ctx.fs.read(path) === undefined) {
        for (const nested of nestedMarkdown(ctx, path)) {
          report(ctx, nested, 1, "rule file must sit at the top of its profile folder");
        }
        continue;
      }
      if (!name.endsWith(".md")) continue;
      if (!RULE_FILE.test(name)) {
        report(ctx, path, 1, "rule file name must be lowercase words joined by -");
      }
      const source = load(ctx, path) as string;
      for (const problem of parseRuleFile(source).problems) {
        report(ctx, path, problem.line, problem.message);
      }
    }
  }
}
