const MAX_SHOWN = 40;

/** Whitespace runs as one space: how evidence and code are compared. */
export const squash = (text: string): string => text.replace(/\s+/g, " ").trim();

/** The pieces of `evidence`: its lines, each split at `…`, squashed, empty ones left out. */
export function evidencePieces(evidence: string): string[] {
  return evidence
    .split(/\r?\n/)
    .flatMap((line) => line.split("…"))
    .map(squash)
    .filter((piece) => piece !== "");
}

/**
 * The first piece of `evidence` that is not in `text`, or undefined when all are. The evidence is
 * split into lines and each line at `…`; a piece and the text are compared with whitespace runs
 * collapsed to one space, so indentation, line breaks and CRLF do not matter, case does. Empty
 * pieces are skipped. A piece is cut to 40 characters.
 */
export function missingPiece(evidence: string, text: string): string | undefined {
  const haystack = squash(text);
  const piece = evidencePieces(evidence).find((p) => !haystack.includes(p));
  if (piece === undefined) return undefined;
  return piece.length > MAX_SHOWN ? `${piece.slice(0, MAX_SHOWN)}…` : piece;
}
