import type { DraftFinding } from "./draft.ts";
import type { CodeSource } from "./source.ts";

/** The most characters of `original`; over it the key is left out, never cut. */
export const MAX_ORIGINAL = 4000;

/**
 * Lines `startLine` to `endLine` (1-based, inclusive) of `text`, each without its trailing `\r`,
 * joined by `\n`.
 */
export function locatedLines(text: string, startLine: number, endLine: number): string {
  return text
    .split("\n")
    .slice(startLine - 1, endLine)
    .map((l) => (l.endsWith("\r") ? l.slice(0, -1) : l))
    .join("\n");
}

/**
 * The findings with `suggestion.original` filled in: the located lines on the new side, for a
 * finding that has `suggestion.code`. A finding without lines or on the old side, or one whose
 * lines are over {@link MAX_ORIGINAL} characters or whose file cannot be read, is returned as it
 * is. Returns new objects; the input is not changed.
 */
export async function withOriginals(
  findings: DraftFinding[],
  source: CodeSource,
): Promise<DraftFinding[]> {
  const out: DraftFinding[] = [];
  for (const f of findings) {
    const { startLine, endLine, side, file } = f.location;
    if (
      f.suggestion?.code === undefined ||
      startLine === undefined ||
      endLine === undefined ||
      side !== "new"
    ) {
      out.push(f);
      continue;
    }
    const text = await source.text(file, "new");
    const original = text === null ? null : locatedLines(text, startLine, endLine);
    out.push(
      original === null || original.length > MAX_ORIGINAL
        ? f
        : { ...f, suggestion: { ...f.suggestion, original } },
    );
  }
  return out;
}
