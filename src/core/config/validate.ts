import type { ErrorObject } from "ajv";
import { Ajv2020 } from "ajv/dist/2020.js";
import schema from "../../../schemas/config.v1.json" with { type: "json" };
import type { ConfigProblem } from "./types.ts";
import type { YamlPath } from "./yaml.ts";

export type Problem = Omit<ConfigProblem, "file">;
export type LineOf = (path: YamlPath, atKey?: boolean) => number;

const ajv = new Ajv2020({ strict: true, allErrors: true, verbose: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
const check = ajv.compile(schema);

const PLACEHOLDERS = ["key", "type", "summary"];
const MAX_SHOWN = 40;

function kindOf(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "list";
  if (typeof value === "object") return "mapping";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

/** A value for an error message, cut short so a pasted secret is not echoed in full. */
function shown(value: unknown): string {
  if (typeof value === "object" && value !== null) return `a ${kindOf(value)}`;
  const text = JSON.stringify(value) ?? String(value);
  return text.length > MAX_SHOWN ? `${text.slice(0, MAX_SHOWN - 1)}…` : text;
}

function withArticle(type: string): string {
  const name = type === "array" ? "list" : type === "object" ? "mapping" : type;
  return `${/^[aeiou]/.test(name) ? "an" : "a"} ${name}`;
}

function pathOf(instancePath: string): YamlPath {
  return instancePath
    .split("/")
    .slice(1)
    .map((s) => s.replaceAll("~1", "/").replaceAll("~0", "~"))
    .map((s) => (/^\d+$/.test(s) ? Number(s) : s));
}

function keyOf(path: YamlPath): string {
  let out = "";
  for (const part of path) out += typeof part === "number" ? `[${part}]` : out ? `.${part}` : part;
  return out;
}

const RANK: Record<string, number> = { type: 0, const: 1, enum: 1 };

function describe(err: ErrorObject, path: YamlPath): string {
  const data = err.data;
  const parent = err.parentSchema as Record<string, unknown> | undefined;
  switch (err.keyword) {
    case "type": {
      if (path.length === 0) return `must be a mapping of keys, not a ${kindOf(data)}`;
      if (path[0] === "stacks" && path.length === 1) {
        return `must be "auto" or a list of profile names (got ${shown(data)})`;
      }
      const type = String(err.params.type);
      return `must be ${withArticle(type)} (got ${kindOf(data)})`;
    }
    case "const":
      return `must be ${JSON.stringify(err.params.allowedValue)} (got ${shown(data)})`;
    case "enum":
      return `must be one of ${(err.params.allowedValues as unknown[]).join(", ")} (got ${shown(data)})`;
    case "minimum":
    case "maximum":
      return `must be an integer from ${parent?.minimum} to ${parent?.maximum} (got ${shown(data)})`;
    case "uniqueItems": {
      const items = data as unknown[];
      return `must not repeat ${shown(items[Number(err.params.j)])}`;
    }
    case "minItems":
    case "minLength":
      return "must not be empty";
    case "pattern": {
      const pattern = String(err.params.pattern);
      if (pattern.startsWith("^https?")) {
        return `must start with http:// or https:// (got ${shown(data)})`;
      }
      if (pattern.startsWith("^customfield_")) {
        return `must be a custom field id such as customfield_10122 (got ${shown(data)})`;
      }
      return `must be lowercase words joined by - (got ${shown(data)})`;
    }
    default:
      return err.message ?? "is invalid";
  }
}

export function validateConfig(value: unknown, lineOf: LineOf, knownStacks?: string[]): Problem[] {
  if (value === undefined) return [];
  const byKey = new Map<string, { rank: number; problem: Problem }>();
  const add = (key: string, rank: number, problem: Problem) => {
    const known = byKey.get(key);
    if (!known || rank < known.rank) byKey.set(key, { rank, problem });
  };

  check(value);
  for (const err of check.errors ?? []) {
    if (err.keyword === "oneOf") continue;
    // The `auto` branch of `stacks` only matters when the value is not a list.
    if (err.schemaPath.startsWith("#/properties/stacks/oneOf/0") && Array.isArray(err.data))
      continue;
    let path = pathOf(err.instancePath);
    if (err.keyword === "additionalProperties") {
      path = [...path, String(err.params.additionalProperty)];
      add(keyOf(path), 2, { line: lineOf(path, true), key: keyOf(path), message: "unknown key" });
      continue;
    }
    add(keyOf(path), RANK[err.keyword] ?? 2, {
      line: lineOf(path),
      key: keyOf(path),
      message: describe(err, path),
    });
  }

  const stacks = (value as { stacks?: unknown } | null)?.stacks;
  if (knownStacks && Array.isArray(stacks)) {
    stacks.forEach((name, i) => {
      const key = `stacks[${i}]`;
      if (
        typeof name === "string" &&
        !byKey.has(key) &&
        !byKey.has("stacks") &&
        !knownStacks.includes(name)
      ) {
        add(key, 2, {
          line: lineOf(["stacks", i]),
          key,
          message: `unknown profile ${JSON.stringify(name)} (available: ${knownStacks.join(", ")})`,
        });
      }
    });
  }

  const doc = value as {
    tracker?: { keyPattern?: unknown };
    mr?: { titleFormat?: unknown };
  };
  const pattern = doc.tracker?.keyPattern;
  if (typeof pattern === "string" && pattern !== "" && !byKey.has("tracker.keyPattern")) {
    try {
      new RegExp(pattern);
    } catch (e) {
      const message = (e as Error).message.split("\n")[0];
      add("tracker.keyPattern", 2, {
        line: lineOf(["tracker", "keyPattern"]),
        key: "tracker.keyPattern",
        message: `not a valid regular expression: ${message}`,
      });
    }
  }
  const format = doc.mr?.titleFormat;
  if (typeof format === "string" && !byKey.has("mr.titleFormat")) {
    for (const m of format.matchAll(/\{([^{}]*)\}/g)) {
      if (!PLACEHOLDERS.includes(m[1] ?? "")) {
        add("mr.titleFormat", 2, {
          line: lineOf(["mr", "titleFormat"]),
          key: "mr.titleFormat",
          message: `unknown placeholder ${m[0]} (allowed: ${PLACEHOLDERS.map((p) => `{${p}}`).join(", ")})`,
        });
        break;
      }
    }
  }
  return [...byKey.values()].map((v) => v.problem).sort((a, b) => a.line - b.line);
}
