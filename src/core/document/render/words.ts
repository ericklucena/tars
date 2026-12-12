import { countSteps } from "../../diagram/render/words.ts";
import { escapeText } from "../../markdown.ts";
import { locationText, plural } from "../../review/render/words.ts";
import type { DocItem, Explanation } from "../types.ts";

/** `2 entry points · flow of 11 steps · 3 dependencies · 4 gotchas`. */
export function explanationCounts(d: Explanation): string {
  const steps = d.flow.diagram.kind === "sequence" ? countSteps(d.flow.diagram.steps) : 0;
  return [
    plural(d.entryPoints.length, "entry point"),
    `flow of ${plural(steps, "step")}`,
    plural(d.dependencies.length, "dependency", "dependencies"),
    plural(d.gotchas.length, "gotcha"),
  ].join(" · ");
}

/** ` · `file:10-40``, where the item is in the code, or empty when it has no source. */
export function itemPlace(item: DocItem): string {
  return item.source ? ` · ${locationText({ ...item.source, side: "new" })}` : "";
}

/** A list line of the Markdown file: `- **name** · `file:10-40`: text`; no place when no source. */
export function itemLine(item: DocItem): string {
  return `- **${escapeText(item.name)}**${itemPlace(item)}: ${item.text}`;
}

/** The first paragraph, at most `max` characters; longer is cut at a word and ends with `…`. */
export function firstParagraph(text: string, max: number): string {
  const para = (text.trim().split(/\n\s*\n/)[0] ?? "").replace(/\s*\n\s*/g, " ");
  if (para.length <= max) return para;
  const cut = para.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  const whole = para[max - 1] === " " || space <= 0;
  return `${(whole ? cut : cut.slice(0, space)).trimEnd()}…`;
}
