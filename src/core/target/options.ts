import type { TargetKind } from "./resolve.ts";

/** The `parseArgs` options that choose a target; the `target` and `review` scripts share them. */
export const TARGET_ARG_OPTIONS = {
  project: { type: "string" },
  worktree: { type: "boolean" },
  branch: { type: "boolean" },
  range: { type: "string" },
  base: { type: "string" },
} as const;

export interface TargetArgValues {
  project?: string;
  worktree?: boolean;
  branch?: boolean;
  range?: string;
  base?: string;
}

export interface TargetOptions {
  kind?: TargetKind;
  range?: string;
  base?: string;
}

/** Applies the rules between target options; the error is the message for exit 2. */
export function targetOptions(values: TargetArgValues): TargetOptions | { error: string } {
  const kinds: TargetKind[] = [];
  if (values.worktree) kinds.push("worktree");
  if (values.branch) kinds.push("branch");
  if (values.range !== undefined) kinds.push("range");
  if (kinds.length > 1) return { error: "choose one of --worktree, --branch, --range" };
  const kind = kinds[0];
  if (values.base !== undefined && (kind === "worktree" || kind === "range")) {
    return { error: "--base cannot be used with --worktree or --range" };
  }
  return { kind, range: values.range, base: values.base };
}
