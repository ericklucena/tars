import { reviewScope } from "../review/scope.ts";
import type { ChangedFile } from "../target/resolve.ts";
import type { MrDraft } from "./draft.ts";
import type { MrForm } from "./types.ts";

/** A short description covers at most this many counted lines... */
export const SHORT_MAX_LINES = 100;
/** ...in at most this many counted files (the script's stand-in for "one area"). */
export const SHORT_MAX_FILES = 3;

/** True when the draft holds something only the full form shows. */
function needsFull(d: MrDraft): boolean {
  const g = d.reviewerGuide;
  return (
    d.changes !== undefined ||
    g.skip !== undefined ||
    g.questions !== undefined ||
    g.focus.length > 0 ||
    d.knownIssues !== undefined ||
    d.diagrams !== undefined ||
    d.deployment !== undefined ||
    d.screenshots !== undefined
  );
}

/**
 * The form of the description (M1). Files ignored by `review.ignore` and binary files are not
 * counted; a file too large to review is, so a huge change never looks small.
 */
export function mrForm(draft: MrDraft, files: ChangedFile[], ignore: string[]): MrForm {
  if (needsFull(draft)) return "full";
  const left = new Set(
    reviewScope(files, ignore)
      .notReviewed.filter((n) => n.reason === "ignored" || n.reason === "binary")
      .map((n) => n.path),
  );
  const counted = files.filter((f) => !left.has(f.path));
  const lines = counted.reduce((sum, f) => sum + f.additions + f.deletions, 0);
  return counted.length <= SHORT_MAX_FILES && lines <= SHORT_MAX_LINES ? "short" : "full";
}
