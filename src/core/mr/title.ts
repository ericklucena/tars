import type { MrType } from "./types.ts";

/**
 * The title from `mr.titleFormat` (M2). With no key, `{key}` and the brackets around it leave the
 * format first: `[{key}]` and `({key})` go, then a bare `{key}`, whitespace collapses, and spaces
 * and `-:|` are trimmed from both ends. That is done to the format, not the finished title, so a
 * summary such as `Fix foo()` is never touched. The placeholders are then replaced in one pass,
 * so a `{type}` inside the summary stays as written.
 */
export function buildTitle(
  format: string,
  parts: { key: string | null; type: MrType; summary: string },
): string {
  let template = format;
  if (parts.key === null) {
    template = template
      .replace(/\[\s*\{key\}\s*\]|\(\s*\{key\}\s*\)/g, "")
      .replaceAll("{key}", "")
      .replace(/\s+/g, " ")
      .replace(/^[\s:|-]+|[\s:|-]+$/g, "");
  }
  const values: Record<string, string> = {
    key: parts.key ?? "",
    type: parts.type,
    summary: parts.summary,
  };
  return template.replace(/\{(key|type|summary)\}/g, (_, name: string) => values[name] as string);
}
