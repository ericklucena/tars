const MAX_SHOWN = 40;

const squash = (text: string): string => text.replace(/\s+/g, " ").trim();

/**
 * The first piece of `evidence` that is not in `text`, or undefined when all are. The evidence is
 * split into lines and each line at `…`; a piece and the text are compared with whitespace runs
 * collapsed to one space, so indentation, line breaks and CRLF do not matter, case does. Empty
 * pieces are skipped. A piece is cut to 40 characters.
 */
export function missingPiece(evidence: string, text: string): string | undefined {
  const haystack = squash(text);
  for (const line of evidence.split(/\r?\n/)) {
    for (const part of line.split("…")) {
      const piece = squash(part);
      if (piece !== "" && !haystack.includes(piece)) {
        return piece.length > MAX_SHOWN ? `${piece.slice(0, MAX_SHOWN)}…` : piece;
      }
    }
  }
  return undefined;
}
