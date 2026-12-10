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
