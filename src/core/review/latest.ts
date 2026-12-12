import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { MrReviewRef } from "../mr/types.ts";
import type { Target } from "../target/resolve.ts";
import { LEVELS } from "./types.ts";

/** Review files read, newest first by name; older ones are not looked at. */
export const MAX_REVIEWS_READ = 50;

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/**
 * The newest saved review of the same commits as `target` (M3): same kind, same `baseSha` and
 * `headSha`. The working tree never matches (no `headSha`: its content is not pinned, so a
 * review of it may describe other code). Files that do not parse or lack the keys are skipped.
 */
export async function latestReview(root: string, target: Target): Promise<MrReviewRef | null> {
  const { baseSha, headSha } = target.refs;
  if (target.kind === "worktree" || headSha === null) return null;
  const dir = join(root, ".tars", "reviews");
  const names = (await readdir(dir).catch(() => [] as string[]))
    .filter((n) => n.endsWith(".json"))
    .sort()
    .reverse()
    .slice(0, MAX_REVIEWS_READ);
  let best: { ref: MrReviewRef; at: number } | null = null;
  for (const name of names) {
    const ref = await read(join(dir, name), `.tars/reviews/${name}`, target.kind, baseSha, headSha);
    if (ref === null) continue;
    const at = Date.parse(ref.createdAt);
    if (best === null || at > best.at) best = { ref, at };
  }
  return best?.ref ?? null;
}

async function read(
  path: string,
  file: string,
  kind: string,
  baseSha: string,
  headSha: string,
): Promise<MrReviewRef | null> {
  try {
    const review = JSON.parse(await readFile(path, "utf8")) as {
      level?: unknown;
      createdAt?: unknown;
      target?: { kind?: unknown; refs?: { baseSha?: unknown; headSha?: unknown } };
      summary?: { counts?: { blocker?: unknown; major?: unknown } };
    };
    const t = review.target;
    if (t?.kind !== kind || t.refs?.baseSha !== baseSha || t.refs?.headSha !== headSha) return null;
    const level = LEVELS.find((l) => l === review.level);
    if (level === undefined || typeof review.createdAt !== "string") return null;
    if (Number.isNaN(Date.parse(review.createdAt))) return null;
    const counts = review.summary?.counts;
    return {
      file,
      level,
      createdAt: review.createdAt,
      open: { blocker: num(counts?.blocker), major: num(counts?.major) },
    };
  } catch {
    return null;
  }
}
