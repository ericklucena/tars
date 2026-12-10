import { stat } from "node:fs/promises";
import { join, relative } from "node:path";
import type { TarsConfig } from "../config/types.ts";
import type { DetectedStack } from "../stacks/detect.ts";
import { listMarkdown } from "./files.ts";
import { projectSources } from "./project.ts";
import type { Layer, Resolved, Source } from "./types.ts";

/** Folder under `profiles/` that holds the language-neutral baseline; never a stack profile. */
export const BASELINE = "baseline";

async function bundled(
  profilesDir: string,
  folder: string,
  layer: Layer,
  profile?: string,
): Promise<Source[]> {
  const dir = join(profilesDir, folder);
  const out: Source[] = [];
  for (const path of await listMarkdown(dir, true)) {
    const rel = relative(dir, path).split("\\").join("/");
    const source: Source = {
      layer,
      id: `tars:profiles/${folder}/${rel}`,
      path,
      bytes: (await stat(path)).size,
    };
    if (profile) source.profile = profile;
    out.push(source);
  }
  return out;
}

export async function resolveGuidelines(opts: {
  root: string;
  config: TarsConfig;
  stacks: DetectedStack[];
  profilesDir: string;
}): Promise<Resolved> {
  const project = await projectSources(opts.root, opts.config.guidelines.extra);
  const stackSources: Source[] = [];
  for (const stack of [...opts.stacks].sort((a, b) => (a.name < b.name ? -1 : 1))) {
    stackSources.push(...(await bundled(opts.profilesDir, stack.name, "stack", stack.name)));
  }
  return {
    layers: [
      { layer: "project", sources: project.sources },
      { layer: "stack", sources: stackSources },
      { layer: "baseline", sources: await bundled(opts.profilesDir, BASELINE, "baseline") },
    ],
    warnings: project.warnings,
  };
}
