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

/**
 * A fenced block, the fence longer than any backtick run inside. `lang` is the info string on the
 * opening fence, such as `sql`; the closing fence has none.
 */
export function fence(text: string, indent = "", lang = ""): string {
  const longest = Math.max(0, ...[...text.matchAll(/`{3,}/g)].map((m) => m[0].length));
  const mark = "`".repeat(Math.max(3, longest + 1));
  return [`${mark}${lang}`, ...text.split("\n"), mark]
    .map((l) => (l === "" ? "" : indent + l))
    .join("\n");
}

/**
 * The language tag for code from `path`: its extension, lower-cased, when that is letters and
 * digits only; empty for no extension (`Dockerfile`), a dotfile with no other dot (`.gitignore`)
 * or an extension such as `c++`. No table of languages: highlighters know the common extensions
 * as aliases and show an unknown tag as plain text.
 */
export function fenceLang(path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return "";
  const ext = name.slice(dot + 1).toLowerCase();
  return /^[a-z0-9]+$/.test(ext) ? ext : "";
}

/** Plain text that is not Markdown: the characters that format inline text get a backslash. */
export function escapeText(text: string): string {
  return text.replace(/[\\`*_[\]<>|~]/g, "\\$&");
}
