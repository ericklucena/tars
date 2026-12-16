import { readFile, realpath } from "node:fs/promises";
import { join, sep } from "node:path";
import { gitTry } from "../target/git.ts";
import { type ChangedFile, type Target, targetDiff } from "../target/resolve.ts";

export interface Hunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
}

export type Side = "old" | "new";

/** What the diff checks read: the hunks of one changed file, and a file's text on one side. */
export interface CodeSource {
  hunks(file: ChangedFile): Promise<Hunk[]>;
  /** The text of a file, or null when it does not exist on that side or cannot be read. */
  text(path: string, side: Side): Promise<string | null>;
}

const HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

/** The `@@ -a,b +c,d @@` headers of a unified diff; a count that is left out is 1. */
export function parseHunks(diff: string): Hunk[] {
  const out: Hunk[] = [];
  for (const line of diff.split("\n")) {
    const m = HEADER.exec(line);
    if (!m) continue;
    out.push({
      oldStart: Number(m[1]),
      oldLines: m[2] === undefined ? 1 : Number(m[2]),
      newStart: Number(m[3]),
      newLines: m[4] === undefined ? 1 : Number(m[4]),
    });
  }
  return out;
}

/** A path as a literal pathspec, so `[x].ts` does not also match `x.ts`. */
const literal = (path: string): string => `:(literal)${path}`;

function memo<K, V>(fn: (key: K) => Promise<V>, keyOf: (key: K) => string): (key: K) => Promise<V> {
  const cache = new Map<string, Promise<V>>();
  return (key) => {
    const id = keyOf(key);
    let hit = cache.get(id);
    if (!hit) {
      hit = fn(key);
      cache.set(id, hit);
    }
    return hit;
  };
}

/**
 * The text of `<root>/<path>` as it is on disk; null when it cannot be read or its real path,
 * symbolic links resolved, leaves the project.
 */
export async function fileOnDisk(root: string, path: string): Promise<string | null> {
  try {
    const [real, base] = await Promise.all([realpath(join(root, path)), realpath(root)]);
    if (!real.startsWith(base + sep)) return null;
    return await readFile(real, "utf8");
  } catch {
    return null;
  }
}

/**
 * Reads from git and the working tree. `new` is the file on disk for a `worktree` target and
 * the file at `headSha` otherwise; `old` is the file at `baseSha`, under its old name for a
 * rename. `<rev>:./<path>` makes git read the path from the project root, which may be a
 * folder inside the repository; `cat-file blob` refuses a folder, as reading one from disk does.
 * A file on disk whose real path leaves the project is missing.
 */
export function gitSource(target: Target): CodeSource {
  const { root, refs } = target;
  const byPath = new Map(target.files.map((f) => [f.path, f]));

  const hunks = memo(
    async (file: ChangedFile) => {
      const paths = [file.path, ...(file.oldPath ? [file.oldPath] : [])].map(literal);
      return parseHunks(await targetDiff(target, paths));
    },
    (file) => file.path,
  );

  const text = memo(
    async ([path, side]: [string, Side]): Promise<string | null> => {
      if (side === "old") {
        const name = byPath.get(path)?.oldPath ?? path;
        return (await gitTry(root, ["cat-file", "blob", `${refs.baseSha}:./${name}`])) ?? null;
      }
      if (target.kind === "worktree") return fileOnDisk(root, path);
      return (await gitTry(root, ["cat-file", "blob", `${refs.headSha}:./${path}`])) ?? null;
    },
    ([path, side]) => `${side}\0${path}`,
  );

  return { hunks, text: (path, side) => text([path, side]) };
}
