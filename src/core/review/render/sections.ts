import { cell, code } from "../../markdown.ts";
import type { NotReviewed, Review } from "../types.ts";
import { SOURCE_LAYERS, shortSourceId } from "./words.ts";

/** The table of files a report left out; `heading` is `Not reviewed` or `Not examined`. */
export function notReviewedSection(list: NotReviewed[], heading: string): string[] {
  const out = [`## ${heading}`, "", "| File | Reason | Detail |", "|---|---|---|"];
  for (const n of list) {
    // An ignored file's detail is the glob that matched: Markdown would read `**` as bold.
    const detail = n.detail === undefined ? "" : n.reason === "ignored" ? code(n.detail) : n.detail;
    out.push(`| ${cell(code(n.path))} | ${n.reason} | ${cell(detail)} |`);
  }
  out.push("");
  return out;
}

/** The stacks, then the guideline sources one per line under their layer; the last section of a file. */
export function sourcesSection(context: Review["context"]): string[] {
  const out = [
    "## Sources",
    "",
    `Stacks: ${context.stacks.length > 0 ? context.stacks.join(", ") : "none"}`,
  ];
  for (const layer of SOURCE_LAYERS) {
    const sources = context.sources.filter((s) => s.layer === layer);
    if (sources.length === 0) continue;
    out.push("", `### ${layer[0]?.toUpperCase()}${layer.slice(1)}`, "");
    for (const s of sources) {
      const only = s.paths && s.paths.length > 0 ? ` · only ${s.paths.map(code).join(", ")}` : "";
      out.push(`- ${code(shortSourceId(s.id))}${only}`);
    }
  }
  return out;
}
