// The agent's final answer, taken from a run's log (testing.md § The runner), and where the
// chat block ends in it.
import { existsSync } from "node:fs";
import { readFile, realpath, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import type { Tool } from "./agent.ts";

export const ANSWER_SUFFIX = ".answer.txt";

// biome-ignore lint/suspicious/noControlCharactersInRegex: matches terminal colour codes
const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The final answer in `log`: for Junie the lines after the last `TASK RESULT` line, for Claude
 * Code the whole log. Colour codes and trailing spaces are removed; `null` when nothing is left.
 */
export function answerOf(log: string, tool: Tool): string | null {
  let lines = log
    .replace(ANSI, "")
    .split("\n")
    .map((l) => l.trimEnd());
  if (tool === "junie") {
    const at = lines.findLastIndex((l) => l.trim().endsWith("TASK RESULT"));
    if (at < 0) return null;
    lines = lines.slice(at + 1);
  }
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  while (lines.length > 0 && lines[0] === "") lines.shift();
  return lines.length === 0 ? null : lines.join("\n");
}

/** A case repository's folder becomes `<project>` and the home folder `~`. */
export function scrubPaths(text: string, tmp: string, home: string): string {
  const root = tmp.replace(/^\/private(?=\/)/, "");
  const repo = new RegExp(`(?:/private)?${escapeRe(root)}/tars-[a-z]+-[A-Za-z0-9]+`, "g");
  let out = text.replace(repo, "<project>");
  if (home !== "" && home !== "/") out = out.split(home).join("~");
  return out;
}

/**
 * Where the chat block ends in `answer`, and what follows. The block's last line is the last
 * non-blank line of `chat`; when it holds `saved` (a path) a line matches by the text before it.
 * The last matching line ends the block. `after` counts the non-blank lines after it, `longest`
 * the longest of them. `null` when no line matches.
 */
export function linesAfterBlock(
  answer: string,
  chat: string,
  saved: string,
): { after: number; longest: number } | null {
  const last = chat.split("\n").findLast((l) => l.trim() !== "");
  if (last === undefined) return null;
  const at = saved === "" ? -1 : last.indexOf(saved);
  const prefix = at >= 0 ? last.slice(0, at) : null;
  const lines = answer.split("\n");
  const end = lines.findLastIndex((l) =>
    prefix === null ? l.trim() === last.trim() : l.trimStart().startsWith(prefix),
  );
  if (end < 0) return null;
  const rest = lines.slice(end + 1).filter((l) => l.trim() !== "");
  return { after: rest.length, longest: Math.max(0, ...rest.map((l) => l.trim().length)) };
}

export const MAX_AFTER_LINE = 200;

/**
 * The problem with what follows the chat block, or `null`: no block, more than one line, a line
 * over 200 characters, or any line when `none` names why there must be none.
 */
export function answerProblem(
  block: { after: number; longest: number } | null,
  none: string | null,
): string | null {
  if (block === null) return "no chat block in the answer";
  if (block.after > 1) return `${block.after} lines after the block; at most 1`;
  if (block.longest > MAX_AFTER_LINE) {
    return `the line after the block is ${block.longest} characters; at most ${MAX_AFTER_LINE}`;
  }
  if (block.after > 0 && none !== null) return `a line after the block; none when ${none}`;
  return null;
}

/** Writes `<base>.answer.txt` from `<base>.log`; true when there was an answer to write. */
export async function writeAnswer(base: string, tool: Tool): Promise<boolean> {
  if (!existsSync(`${base}.log`)) return false;
  const answer = answerOf(await readFile(`${base}.log`, "utf8"), tool);
  if (answer === null) return false;
  const tmp = await realpath(tmpdir());
  await writeFile(`${base}${ANSWER_SUFFIX}`, `${scrubPaths(answer, tmp, homedir())}\n`);
  return true;
}
