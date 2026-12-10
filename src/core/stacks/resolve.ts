import type { TarsConfig } from "../config/types.ts";
import { type DetectedStack, detectStacks } from "./detect.ts";
import type { Profile } from "./profiles.ts";

export interface ResolvedStacks {
  source: "detected" | "config";
  stacks: DetectedStack[];
}

/** `stacks: auto` detects; a list is taken as given, with no search. */
export async function resolveStacks(
  root: string,
  config: TarsConfig,
  profiles: Profile[],
): Promise<ResolvedStacks> {
  if (config.stacks === "auto") {
    return { source: "detected", stacks: await detectStacks(root, profiles) };
  }
  return { source: "config", stacks: config.stacks.map((name) => ({ name, markers: [] })) };
}
