import { parseRuleRef } from "../guidelines/rules.ts";

export type FindingRuleRef =
  | { kind: "profile"; folder: string; area: string; id?: string }
  | { kind: "project"; sourceId: string };

const PROJECT = "project:";

/**
 * Splits the rule reference of a finding: a bundled rule (`parseRuleRef`) or `project:<source id>`.
 * Undefined when it breaks the grammar. Whether it names a listed source is checked elsewhere.
 */
export function parseFindingRuleRef(ref: string): FindingRuleRef | undefined {
  if (ref.startsWith(PROJECT)) {
    const sourceId = ref.slice(PROJECT.length);
    if (sourceId === "" || sourceId.startsWith("/") || /[\r\n]/.test(sourceId)) return undefined;
    if (sourceId.split("/").includes("..")) return undefined;
    return { kind: "project", sourceId };
  }
  const parsed = parseRuleRef(ref);
  return parsed && { kind: "profile", ...parsed };
}

/**
 * The rule reference a broken one most likely meant, from a source path with a rule id:
 * `tars:profiles/baseline/security.md#injection` and `profiles/baseline/security#injection`
 * give `baseline/security#injection`. Undefined when no such reading parses.
 */
export function suggestRuleRef(ref: string): string | undefined {
  const hash = ref.indexOf("#");
  if (hash < 0) return undefined;
  const segments = ref.slice(0, hash).replace(/\.md$/, "").split("/");
  if (segments.length < 2) return undefined;
  const guess = `${segments.slice(-2).join("/")}${ref.slice(hash)}`;
  return parseRuleRef(guess) && guess !== ref ? guess : undefined;
}
