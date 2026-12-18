import { cleanText } from "../../core/tickets/text.ts";

/** Nesting deeper than this is ignored, and so is anything past this many characters. */
const MAX_DEPTH = 40;
const MAX_CHARS = 30_000;

type Obj = Record<string, unknown>;
interface Ctx {
  left: number;
}

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const kids = (n: Obj): Obj[] => (Array.isArray(n.content) ? n.content.filter(isObj) : []);
const attr = (n: Obj, key: string): unknown => (isObj(n.attrs) ? n.attrs[key] : undefined);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

const INLINE = new Set([
  "text",
  "hardBreak",
  "mention",
  "emoji",
  "inlineCard",
  "status",
  "date",
  "media",
]);
const LISTS = new Set(["bulletList", "orderedList", "taskList"]);

function link(n: Obj): string {
  if (!Array.isArray(n.marks)) return "";
  for (const mark of n.marks) {
    if (isObj(mark) && mark.type === "link") return str(isObj(mark.attrs) ? mark.attrs.href : "");
  }
  return "";
}

function date(timestamp: unknown): string {
  const d = new Date(Number(timestamp));
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

function inline(n: Obj, depth: number, ctx: Ctx): string {
  if (depth > MAX_DEPTH || ctx.left <= 0) return "";
  let out: string;
  switch (n.type) {
    case "text": {
      const text = str(n.text);
      const href = link(n);
      out = href !== "" && href !== text ? `${text} (${href})` : text;
      break;
    }
    case "hardBreak":
      out = "\n";
      break;
    case "mention":
      out = str(attr(n, "text")) || "@user";
      break;
    case "emoji":
      out = str(attr(n, "text")) || str(attr(n, "shortName"));
      break;
    case "inlineCard":
      out = str(attr(n, "url"));
      break;
    case "status":
      out = str(attr(n, "text"));
      break;
    case "date":
      out = date(attr(n, "timestamp"));
      break;
    case "media":
      out = "[attachment]";
      break;
    default:
      // The children charged the budget already.
      return kids(n)
        .map((c) => inline(c, depth + 1, ctx))
        .join("");
  }
  ctx.left -= out.length;
  return out;
}

/** The blocks of a node's children; a run of inline children is one block. */
function blocks(n: Obj, depth: number, ctx: Ctx): string[][] {
  const out: string[][] = [];
  let run = "";
  const flush = (): void => {
    if (run !== "") out.push(run.split("\n"));
    run = "";
  };
  for (const child of kids(n)) {
    if (ctx.left <= 0) break;
    if (typeof child.type === "string" && INLINE.has(child.type)) {
      run += inline(child, depth + 1, ctx);
      continue;
    }
    flush();
    out.push(block(child, depth + 1, ctx));
  }
  flush();
  return out.filter((b) => b.some((line) => line.trim() !== ""));
}

const flat = (n: Obj, depth: number, ctx: Ctx): string[] => blocks(n, depth, ctx).flat();

function indent(lines: string[], first: string): string[] {
  return lines.map((line, i) => (i === 0 ? `${first}${line}` : `  ${line}`));
}

function list(n: Obj, depth: number, ctx: Ctx): string[] {
  const out: string[] = [];
  const start = Number(attr(n, "order"));
  let count = Number.isInteger(start) ? start : 1;
  for (const item of kids(n)) {
    if (ctx.left <= 0) break;
    if (LISTS.has(String(item.type))) {
      out.push(...block(item, depth + 1, ctx).map((line) => `  ${line}`));
      continue;
    }
    const lines = flat(item, depth + 1, ctx);
    if (n.type === "taskList") {
      out.push(...indent(lines, attr(item, "state") === "DONE" ? "[x] " : "[ ] "));
    } else if (n.type === "orderedList") {
      out.push(...indent(lines, `${count++}. `));
    } else {
      out.push(...indent(lines, "- "));
    }
  }
  return out;
}

function table(n: Obj, depth: number, ctx: Ctx): string[] {
  const rows: string[] = [];
  for (const row of kids(n)) {
    if (ctx.left <= 0) break;
    ctx.left -= 1;
    rows.push(
      kids(row)
        .map((cell) => flat(cell, depth + 2, ctx).join(" "))
        .join(" | "),
    );
  }
  return rows;
}

function block(n: Obj, depth: number, ctx: Ctx): string[] {
  if (depth > MAX_DEPTH || ctx.left <= 0) return [];
  ctx.left -= 1; // a node costs something even when it prints nothing
  switch (n.type) {
    case "paragraph":
    case "heading": {
      const text = kids(n)
        .map((c) => inline(c, depth + 1, ctx))
        .join("");
      return text.split("\n");
    }
    case "blockquote":
      return flat(n, depth, ctx).map((line) => `> ${line}`);
    case "rule":
      return ["---"];
    case "codeBlock": {
      const text = kids(n)
        .map((c) => str(c.text))
        .join("");
      ctx.left -= text.length;
      return text.split("\n");
    }
    case "bulletList":
    case "orderedList":
    case "taskList":
      return list(n, depth, ctx);
    case "table":
      return table(n, depth, ctx);
    case "mediaSingle":
    case "mediaGroup":
      return kids(n)
        .filter((c) => c.type === "media")
        .map(() => "[attachment]");
    default:
      return flat(n, depth, ctx);
  }
}

/**
 * The text of an Atlassian Document Format tree: what a person reads, no marks, links as
 * `text (url)`. Pure and bounded; the caller clips it. Anything that is not a node gives "".
 */
export function adfToText(root: unknown): string {
  if (typeof root === "string") return cleanText(root);
  if (!isObj(root)) return "";
  const ctx: Ctx = { left: MAX_CHARS };
  const top = root.type === "doc" ? blocks(root, 0, ctx) : blocks({ content: [root] }, 0, ctx);
  return cleanText(top.map((b) => b.join("\n")).join("\n\n"));
}
