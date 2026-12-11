import { globToRegExp } from "../glob.ts";
import type { ChangedFile } from "../target/resolve.ts";
import type { NotReviewed } from "./types.ts";

/** Changed lines one chunk holds, at most; a bigger file gets a chunk of its own. */
export const CHUNK_LINES = 800;
/** Changed lines above which a file is not reviewed. */
export const MAX_FILE_LINES = 2000;

export interface Chunk {
  files: string[];
  lines: number;
}

export interface Scope {
  chunks: Chunk[];
  notReviewed: NotReviewed[];
}

const byPath = (a: ChangedFile, b: ChangedFile): number =>
  a.path < b.path ? -1 : a.path > b.path ? 1 : 0;

/**
 * What is reviewed. Each file, in path order, is left out as `ignored` (a `review.ignore` glob
 * matches; the first one is named), then `binary`, then `too-large`. The rest is packed into
 * chunks in path order, so a folder's files stay together.
 */
export function reviewScope(files: ChangedFile[], ignore: string[]): Scope {
  const globs = ignore.map((glob) => ({ glob, re: globToRegExp(glob) }));
  const notReviewed: NotReviewed[] = [];
  const chunks: Chunk[] = [];
  for (const file of [...files].sort(byPath)) {
    const lines = file.additions + file.deletions;
    const hit = globs.find((g) => g.re.test(file.path));
    if (hit) {
      notReviewed.push({ path: file.path, reason: "ignored", detail: hit.glob });
    } else if (file.binary) {
      notReviewed.push({ path: file.path, reason: "binary" });
    } else if (lines > MAX_FILE_LINES) {
      notReviewed.push({
        path: file.path,
        reason: "too-large",
        detail: `${lines} changed lines; the limit is ${MAX_FILE_LINES}`,
      });
    } else {
      const last = chunks[chunks.length - 1];
      if (last && last.lines + lines <= CHUNK_LINES) {
        last.files.push(file.path);
        last.lines += lines;
      } else {
        chunks.push({ files: [file.path], lines });
      }
    }
  }
  return { chunks, notReviewed };
}
