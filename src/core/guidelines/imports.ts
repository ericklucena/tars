import { parse } from "yaml";

/** `@path` imports in Claude Code's syntax, outside fenced blocks and code spans. */
export function findImports(text: string): string[] {
  const kept: string[] = [];
  let fence: string | null = null;
  for (const line of text.split(/\r?\n/)) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = null;
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    kept.push(line.replace(/`[^`]*`/g, " "));
  }
  const found: string[] = [];
  for (const m of kept.join("\n").matchAll(/(?<![\w.@])@((?:\\ |[^\s"'`<>()[\]{}])+)/g)) {
    const path = (m[1] ?? "").replace(/[.,;:!?]+$/, "").replaceAll("\\ ", " ");
    // `@Override` and the like are not paths.
    if (path.includes("/") || path.includes(".")) found.push(path);
  }
  return [...new Set(found)];
}

/** The `paths` of a rules file's front matter, as a list; undefined when there are none. */
export function readPathsFrontMatter(text: string): string[] | undefined {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match) return undefined;
  let data: unknown;
  try {
    data = parse(match[1] ?? "");
  } catch {
    return undefined;
  }
  const value = (data as { paths?: unknown } | null)?.paths;
  const list =
    typeof value === "string"
      ? value.split(",")
      : Array.isArray(value)
        ? value.filter((v): v is string => typeof v === "string")
        : [];
  const paths = list.map((p) => p.trim()).filter((p) => p !== "");
  return paths.length > 0 ? paths : undefined;
}
