/** Text in a code span, with a fence long enough for any backticks inside it. */
export function code(text: string): string {
  const longest = Math.max(0, ...[...text.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = "`".repeat(longest + 1);
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}

/** Text in a table cell: a `|` would end the cell. */
export function cell(text: string): string {
  return text.replaceAll("|", "\\|");
}

/** A fenced block, no language tag, the fence longer than any backtick run inside. */
export function fence(text: string, indent = ""): string {
  const longest = Math.max(0, ...[...text.matchAll(/`{3,}/g)].map((m) => m[0].length));
  const mark = "`".repeat(Math.max(3, longest + 1));
  return [mark, ...text.split("\n"), mark].map((l) => (l === "" ? "" : indent + l)).join("\n");
}
