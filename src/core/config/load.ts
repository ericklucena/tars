import { readFile, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { mergeConfig } from "./merge.ts";
import type { ConfigProblem, Origin, TarsConfig } from "./types.ts";
import { type Problem, validateConfig } from "./validate.ts";
import { readYaml } from "./yaml.ts";

export class ConfigReadError extends Error {}

export interface LoadOptions {
  root: string;
  personalPath: string;
  home: string;
  cwd: string;
  /** Names of the bundled profiles; when given, `stacks` must name only these. */
  knownStacks?: string[];
}

export type LoadResult =
  | {
      ok: true;
      root: string;
      files: { personal: string | null; project: string | null };
      config: TarsConfig;
      origin: Record<string, Origin>;
    }
  | { ok: false; problems: ConfigProblem[] };

/** `$XDG_CONFIG_HOME/tars`; a missing, empty or relative variable is ignored. */
export function tarsConfigDir(env: NodeJS.ProcessEnv, home: string): string {
  const xdg = env.XDG_CONFIG_HOME;
  const base = xdg && isAbsolute(xdg) ? xdg : join(home, ".config");
  return join(base, "tars");
}

/** `$XDG_CONFIG_HOME/tars/config.yml`. */
export function personalConfigPath(env: NodeJS.ProcessEnv, home: string): string {
  return join(tarsConfigDir(env, home), "config.yml");
}

async function isDir(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null))?.isDirectory() ?? false;
}

/** The nearest directory, going up, with a `.tars/` directory or a `.git` entry. */
export async function findProjectRoot(cwd: string): Promise<string> {
  let dir = resolve(cwd);
  for (;;) {
    if ((await isDir(join(dir, ".tars"))) || (await stat(join(dir, ".git")).catch(() => null))) {
      return dir;
    }
    const up = dirname(dir);
    if (up === dir) return resolve(cwd);
    dir = up;
  }
}

function inside(base: string, abs: string): string | null {
  const rel = relative(base, abs);
  return rel === "" || rel.startsWith("..") || isAbsolute(rel) ? null : rel;
}

/** The personal file shows as `~/…`, the project file relative to the working directory. */
export function displayPath(
  abs: string,
  home: string,
  cwd: string,
  kind: "personal" | "project",
): string {
  if (kind === "project") {
    const rel = inside(cwd, abs);
    if (rel) return rel;
  }
  const fromHome = inside(home, abs);
  return fromHome ? `~/${fromHome}` : abs;
}

export function formatProblems(problems: ConfigProblem[]): string {
  const lines = problems.map(
    (p) => `${p.file}:${p.line}: ${p.key ? `${p.key}: ` : ""}${p.message}`,
  );
  lines.push(`config: ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
  return `${lines.join("\n")}\n`;
}

async function readOne(
  path: string,
  shownAs: string,
  knownStacks?: string[],
): Promise<{ present: boolean; value?: object; problems: ConfigProblem[] }> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { present: false, problems: [] };
    throw new ConfigReadError(`cannot read ${shownAs}: ${(e as Error).message}`);
  }
  const tag = (ps: Problem[]): ConfigProblem[] => ps.map((p) => ({ ...p, file: shownAs }));
  const yaml = readYaml(text);
  if (!yaml.ok)
    return { present: true, problems: tag(yaml.problems.map((p) => ({ ...p, key: "" }))) };
  const problems = tag(validateConfig(yaml.value, yaml.lineOf, knownStacks));
  const value = yaml.value as object | undefined;
  return { present: true, value: problems.length === 0 ? value : undefined, problems };
}

export async function loadConfig(opts: LoadOptions): Promise<LoadResult> {
  const projectPath = join(opts.root, ".tars", "config.yml");
  const personal = await readOne(
    opts.personalPath,
    displayPath(opts.personalPath, opts.home, opts.cwd, "personal"),
    opts.knownStacks,
  );
  const project = await readOne(
    projectPath,
    displayPath(projectPath, opts.home, opts.cwd, "project"),
    opts.knownStacks,
  );
  const problems = [...personal.problems, ...project.problems];
  if (problems.length > 0) return { ok: false, problems };
  const { config, origin } = mergeConfig(personal.value, project.value);
  return {
    ok: true,
    root: opts.root,
    files: {
      personal: personal.present ? opts.personalPath : null,
      project: project.present ? projectPath : null,
    },
    config,
    origin,
  };
}
