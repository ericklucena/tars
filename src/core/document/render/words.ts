import { countSteps } from "../../diagram/render/words.ts";
import type { SourceRef } from "../../diagram/types.ts";
import { code, escapeText } from "../../markdown.ts";
import { locationText, plural } from "../../review/render/words.ts";
import type { Brainstorm, DocCommand, DocItem, Explanation, Onboarding } from "../types.ts";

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

/** `2 run commands · 1 test command · 7 parts · 4 conventions · 3 places to start`; parts are the diagram's nodes. */
export function onboardingCounts(d: Onboarding): string {
  const parts =
    d.architecture.diagram.kind === "component" ? d.architecture.diagram.nodes.length : 0;
  return [
    plural(d.howToRun.commands.length, "run command"),
    plural(d.howToTest.commands.length, "test command"),
    plural(parts, "part"),
    plural(d.conventions.length, "convention"),
    plural(d.whereToStart.length, "place to start", "places to start"),
  ].join(" · ");
}

/** `6 decisions · 2 set aside · 3 open questions · 2 risks · 4 next steps`. */
export function brainstormCounts(d: Brainstorm): string {
  return [
    plural(d.decisions.length, "decision"),
    `${d.rejected.length} set aside`,
    plural(d.openQuestions.length, "open question"),
    plural(d.risks.length, "risk"),
    plural(d.nextSteps.length, "next step"),
  ].join(" · ");
}

/** A list line of a guide: `- `npm test` · `package.json:9`: text`. */
export function commandLine(c: DocCommand): string {
  return `- ${code(c.command)}${itemPlace(c)}: ${c.text}`;
}

/** ` · `file:10-40``, where the item is in the code, or empty when it has no source. */
export function itemPlace(item: { source?: SourceRef }): string {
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
