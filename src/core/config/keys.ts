import schema from "../../../schemas/config.v1.json" with { type: "json" };
import { DEFAULT_CONFIG } from "./types.ts";

/** How a key's text is turned into a value. The schema checks the result. */
export type KeyKind = "integer" | "string" | "choice" | "list" | "stacks";

export interface ConfigKey {
  /** Dotted path, e.g. `voice.humor`. */
  path: string;
  kind: KeyKind;
  default: unknown;
  /** The file `set` writes when the user names none. */
  file: "personal" | "project";
}

/** Keys that are a taste, not a team rule, go to the personal file. */
const PERSONAL = new Set(["voice.humor"]);

export const SHORT_NAMES: Record<string, string> = {
  humor: "voice.humor",
  level: "review.defaultLevel",
  renderers: "review.renderers",
};

interface SchemaNode {
  type?: string;
  enum?: unknown[];
  const?: unknown;
  oneOf?: unknown[];
  properties?: Record<string, SchemaNode>;
}

function kindOf(node: SchemaNode): KeyKind {
  if (node.oneOf) return "stacks";
  if (node.enum || node.const !== undefined) return "choice";
  if (node.type === "integer") return "integer";
  if (node.type === "array") return "list";
  return "string";
}

function valueAt(tree: unknown, path: string[]): unknown {
  let at = tree;
  for (const part of path) {
    if (typeof at !== "object" || at === null) return undefined;
    at = (at as Record<string, unknown>)[part];
  }
  return at;
}

function collect(props: Record<string, SchemaNode>, prefix: string[], out: ConfigKey[]): void {
  for (const [name, node] of Object.entries(props)) {
    const path = [...prefix, name];
    if (node.properties) {
      collect(node.properties, path, out);
    } else if (path.join(".") !== "version") {
      const dotted = path.join(".");
      out.push({
        path: dotted,
        kind: kindOf(node),
        default: valueAt(DEFAULT_CONFIG, path),
        file: PERSONAL.has(dotted) ? "personal" : "project",
      });
    }
  }
}

/** Every settable key, in schema order. `version` is not settable. */
export const CONFIG_KEYS: ConfigKey[] = (() => {
  const out: ConfigKey[] = [];
  collect((schema as unknown as SchemaNode).properties ?? {}, [], out);
  return out;
})();

/** A dotted key or a short name; `undefined` when it is neither. */
export function resolveKey(name: string): ConfigKey | undefined {
  const dotted = SHORT_NAMES[name] ?? name;
  return CONFIG_KEYS.find((k) => k.path === dotted);
}

/** Splits on commas that are not inside `{}` or `[]`, so a glob like `*.{ts,js}` stays whole. */
function splitList(text: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "{" || ch === "[") depth++;
    if (ch === "}" || ch === "]") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      items.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  items.push(current);
  return items.map((s) => s.trim()).filter((s) => s !== "");
}

function toList(text: string): string[] {
  const t = text.trim();
  const inner = t.startsWith("[") && t.endsWith("]") ? t.slice(1, -1) : t;
  return splitList(inner);
}

export type Parsed = { ok: true; value: unknown } | { ok: false; message: string };

/** The user's text as the key's value. No YAML parsing: `{key} {type}: {summary}` stays text. */
export function parseValue(key: ConfigKey, text: string): Parsed {
  const t = text.trim();
  switch (key.kind) {
    case "integer":
      return /^-?\d+$/.test(t)
        ? { ok: true, value: Number(t) }
        : { ok: false, message: `${key.path}: must be an integer (got ${JSON.stringify(t)})` };
    case "list":
      return { ok: true, value: toList(t) };
    case "stacks":
      return { ok: true, value: t === "auto" ? "auto" : toList(t) };
    default:
      return { ok: true, value: t };
  }
}

export { valueAt };
