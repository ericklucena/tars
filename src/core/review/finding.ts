import { readdir, readFile, realpath } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { lineCount } from "./check.ts";
import { evidencePieces, missingPiece, squash } from "./evidence.ts";
import { MAX_REVIEWS_READ } from "./latest.ts";
import type { Finding, Review } from "./types.ts";
import { validateReview } from "./validate.ts";

/** Why `/tars-fix` cannot read a finding; the message is shown to the user. */
export class FindingError extends Error {}

export interface FoundReview {
  /** Project-relative path of the `.json`. */
  file: string;
  review: Review;
}

/** Where a finding's code is now, in the working tree. */
export interface Place {
  state: "current" | "moved" | "changed" | "missing" | "removed-code" | "file";
  startLine?: number;
  endLine?: number;
}

const DIR = ".tars/reviews";

async function load(path: string): Promise<Review | null> {
  try {
    const json: unknown = JSON.parse(await readFile(path, "utf8"));
    return validateReview(json).length === 0 ? (json as Review) : null;
  } catch {
    return null;
  }
}

const unreadable = (file: string): FindingError =>
  new FindingError(`not a TARS review this version can read: ${file}`);

/**
 * The review `given` names (a path, or a file name in `.tars/reviews/`; the extension of any
 * rendering, or none, means the `.json`), otherwise the one created last. Finding ids differ
 * between reviews, so a newest file that cannot be read is an error, never skipped for an older.
 */
export async function findReview(root: string, given?: string): Promise<FoundReview> {
  return given === undefined ? newest(root) : named(root, given);
}

async function named(root: string, given: string): Promise<FoundReview> {
  const json = `${given.replace(/\.(json|md|html)$/, "")}.json`;
  const path = /[/\\]/.test(json) ? resolve(root, json) : resolve(root, DIR, json);
  const real = await realpath(path).catch(() => null);
  if (real === null) throw new FindingError(`review not found: ${given}`);
  const dir = await realpath(resolve(root, DIR)).catch(() => null);
  if (dir === null || !real.startsWith(dir + sep)) {
    throw new FindingError(`the review must be inside ${DIR}/: ${given}`);
  }
  const file = `${DIR}/${real.slice(dir.length + 1)}`;
  const review = await load(real);
  if (review === null) throw unreadable(file);
  return { file, review };
}

async function newest(root: string): Promise<FoundReview> {
  const names = (await readdir(join(root, DIR)).catch(() => [] as string[]))
    .filter((n) => n.endsWith(".json"))
    .sort()
    .reverse()
    .slice(0, MAX_REVIEWS_READ);
  let best: FoundReview | null = null;
  for (const [i, name] of names.entries()) {
    const file = `${DIR}/${name}`;
    const review = await load(join(root, file));
    if (review === null) {
      if (i === 0) throw unreadable(file);
      continue;
    }
    if (best === null || Date.parse(review.createdAt) > Date.parse(best.review.createdAt)) {
      best = { file, review };
    }
  }
  if (best === null) throw new FindingError(`no review in ${DIR}/; run /tars-review first`);
  return best;
}

/** The finding with this id, in either case. */
export function findingById({ file, review }: FoundReview, id: string): Finding {
  const found = review.findings.find((f) => f.id === id.toUpperCase());
  if (found) return found;
  if (review.findings.length === 0) throw new FindingError(`${file} has no findings`);
  const ids = review.findings.map((f) => f.id).join(", ");
  throw new FindingError(`no finding ${id} in ${file} (findings: ${ids})`);
}

/** The 1-based lines of `text` on which `piece` starts, comparing as `missingPiece` does. */
function linesOf(piece: string, text: string): number[] {
  let haystack = "";
  const starts: { at: number; line: number }[] = [];
  for (const [i, raw] of text.split("\n").entries()) {
    const line = squash(raw);
    if (line === "") continue;
    if (haystack !== "") haystack += " ";
    starts.push({ at: haystack.length, line: i + 1 });
    haystack += line;
  }
  const out: number[] = [];
  for (let at = haystack.indexOf(piece); at >= 0; at = haystack.indexOf(piece, at + 1)) {
    out.push(starts.findLast((s) => s.at <= at)?.line ?? 1);
  }
  return out;
}

/** Where the finding's code is in `text`, the file as it is now; null when it is not there. */
export function placeOf(finding: Finding, text: string | null): Place {
  const { startLine, endLine, side } = finding.location;
  if (side === "old") return { state: "removed-code" };
  if (text === null) return { state: "missing" };
  if (missingPiece(finding.evidence, text) !== undefined) return { state: "changed" };
  if (startLine === undefined || endLine === undefined) return { state: "file" };
  const first = evidencePieces(finding.evidence)[0];
  const found = first === undefined ? [] : linesOf(first, text);
  if (found.length === 0 || found.some((l) => l >= startLine && l <= endLine)) {
    return { state: "current", startLine, endLine };
  }
  const start = found.reduce((a, b) => (Math.abs(b - startLine) < Math.abs(a - startLine) ? b : a));
  const end = Math.min(start + endLine - startLine, lineCount(text));
  return { state: "moved", startLine: start, endLine: end };
}
