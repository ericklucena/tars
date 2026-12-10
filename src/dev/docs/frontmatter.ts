/** Front matter as the extension files use it: flat `key: value` lines between two `---` lines. */
export interface FrontMatter {
  values: Map<string, string | boolean>;
  /** 1-based line of each key. */
  lines: Map<string, number>;
  /** 1-based line of the first line after the closing `---`. */
  bodyStart: number;
}

export type FrontMatterResult =
  | { ok: true; fm: FrontMatter }
  | { ok: false; line: number; message: string };

const KEY_LINE = /^([A-Za-z][\w-]*):(?:\s+(.*)|\s*)$/;

function readValue(raw: string): string | boolean | undefined {
  const text = raw.trim();
  if (text === "true") return true;
  if (text === "false") return false;
  const quote = text[0];
  if (quote === '"' || quote === "'") {
    return text.length >= 2 && text.endsWith(quote) ? text.slice(1, -1) : undefined;
  }
  if (/^[[{|>&*!]/.test(text)) return undefined;
  // YAML reads ": " inside a plain value as a nested mapping and " #" as a comment: quote them.
  if (/: |:$| #/.test(text)) return undefined;
  return text;
}

export function readFrontMatter(source: string): FrontMatterResult {
  const lines = source.split(/\r?\n/);
  if (lines[0] !== "---") {
    return { ok: false, line: 1, message: "front matter missing (must open on line 1 with ---)" };
  }
  const values = new Map<string, string | boolean>();
  const keyLines = new Map<string, number>();
  for (let i = 1; i < lines.length; i++) {
    const text = lines[i] ?? "";
    if (text === "---") return { ok: true, fm: { values, lines: keyLines, bodyStart: i + 2 } };
    if (text.trim() === "" || text.startsWith("#")) continue;
    const match = KEY_LINE.exec(text);
    const value = match ? readValue(match[2] ?? "") : undefined;
    if (!match || value === undefined) {
      return { ok: false, line: i + 1, message: `front matter: cannot read line: ${text}` };
    }
    values.set(match[1] as string, value);
    keyLines.set(match[1] as string, i + 1);
  }
  return { ok: false, line: 1, message: "front matter not closed (missing ---)" };
}
