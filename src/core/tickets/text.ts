/**
 * True for a character to drop: controls other than newline, then text a reader cannot see but the
 * model reads (zero-width characters and bidirectional controls).
 */
function hidden(code: number): boolean {
  return (
    (code < 0x20 && code !== 0x0a) ||
    (code >= 0x7f && code <= 0x9f) ||
    (code >= 0x200b && code <= 0x200d) ||
    code === 0x2060 ||
    code === 0xfeff ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2066 && code <= 0x2069)
  );
}

/** Plain text a person and the model read the same way. */
export function cleanText(text: string): string {
  const visible = Array.from(text.replace(/\r\n?/g, "\n").replace(/\t/g, " "))
    .filter((ch) => !hidden(ch.codePointAt(0) ?? 0))
    .join("");
  return visible
    .replace(/[^\S\n]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface Clipped {
  text: string;
  clipped: boolean;
}

/**
 * At most `max` code points. A longer text keeps its start, loses trailing whitespace and ends with
 * `marker`, which counts in `max`. A pair of UTF-16 units is never split.
 */
export function clip(text: string, max: number, marker: string): Clipped {
  const points = Array.from(text);
  if (points.length <= max) return { text, clipped: false };
  const mark = Array.from(marker);
  if (mark.length >= max) return { text: mark.slice(0, Math.max(0, max)).join(""), clipped: true };
  return {
    text: `${points
      .slice(0, max - mark.length)
      .join("")
      .trimEnd()}${marker}`,
    clipped: true,
  };
}
