import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import { findProjectRoot, type LoadResult, loadConfig, personalConfigPath } from "./config/load.ts";
import type { Origin, TarsConfig } from "./config/types.ts";
import { resolveGuidelines } from "./guidelines/resolve.ts";
import type { Resolved } from "./guidelines/types.ts";
import { loadProfiles } from "./stacks/profiles.ts";
import { type ResolvedStacks, resolveStacks } from "./stacks/resolve.ts";

export interface Context {
  root: string;
  files: { personal: string | null; project: string | null };
  config: TarsConfig;
  origin: Record<string, Origin>;
  stacks: ResolvedStacks;
  layers: Resolved["layers"];
  warnings: string[];
}

export type ContextResult = ({ ok: true } & Context) | Extract<LoadResult, { ok: false }>;

/** `--project` when given (null when it is not a directory), else the nearest project root. */
export async function projectRoot(cwd: string, project?: string): Promise<string | null> {
  if (project === undefined) return findProjectRoot(cwd);
  const root = resolve(cwd, project);
  return (await stat(root).catch(() => null))?.isDirectory() ? root : null;
}

/**
 * Config, stacks and guidelines for a project. Throws `ConfigReadError` or `ProfileError` when a
 * file cannot be read; an invalid config is a `{ ok: false }` result.
 */
export async function loadContext(opts: {
  root: string;
  cwd: string;
  home: string;
  env: NodeJS.ProcessEnv;
  profilesDir: string;
}): Promise<ContextResult> {
  const profiles = await loadProfiles(opts.profilesDir);
  const loaded = await loadConfig({
    root: opts.root,
    personalPath: personalConfigPath(opts.env, opts.home),
    home: opts.home,
    cwd: opts.cwd,
    knownStacks: profiles.map((p) => p.name),
  });
  if (!loaded.ok) return loaded;
  const stacks = await resolveStacks(opts.root, loaded.config, profiles);
  const { layers, warnings } = await resolveGuidelines({
    root: opts.root,
    config: loaded.config,
    stacks: stacks.stacks,
    profilesDir: opts.profilesDir,
  });
  return {
    ok: true,
    root: loaded.root,
    files: loaded.files,
    config: loaded.config,
    origin: loaded.origin,
    stacks,
    layers,
    warnings,
  };
}
