import assert from "node:assert/strict";
import { test } from "node:test";
import schema from "../../../schemas/config.v1.json" with { type: "json" };
import { CONFIG_KEYS, parseValue, resolveKey, SHORT_NAMES } from "./keys.ts";

function key(name: string) {
  const k = resolveKey(name);
  assert.ok(k, `no key ${name}`);
  return k;
}

function leaves(props: Record<string, { properties?: object }>, prefix = ""): string[] {
  return Object.entries(props).flatMap(([name, node]) =>
    node.properties
      ? leaves(node.properties as Record<string, { properties?: object }>, `${prefix}${name}.`)
      : [`${prefix}${name}`],
  );
}

test("every schema key but version is settable, in schema order", () => {
  const expected = leaves(schema.properties as Record<string, { properties?: object }>).filter(
    (k) => k !== "version",
  );
  assert.deepEqual(
    CONFIG_KEYS.map((k) => k.path),
    expected,
  );
});

test("defaults and kinds come from the schema and DEFAULT_CONFIG", () => {
  assert.deepEqual([key("voice.humor").kind, key("voice.humor").default], ["integer", 30]);
  assert.equal(key("review.defaultLevel").kind, "choice");
  assert.equal(key("review.renderers").kind, "list");
  assert.equal(key("stacks").kind, "stacks");
  assert.equal(key("vcs.url").default, undefined);
  assert.equal(key("mr.titleFormat").kind, "string");
});

test("short names resolve; version and unknown names do not", () => {
  assert.deepEqual(Object.keys(SHORT_NAMES), ["humor", "level", "renderers"]);
  assert.equal(resolveKey("humor")?.path, "voice.humor");
  assert.equal(resolveKey("level")?.path, "review.defaultLevel");
  assert.equal(resolveKey("renderers")?.path, "review.renderers");
  assert.equal(resolveKey("review.ignore")?.path, "review.ignore");
  assert.equal(resolveKey("version"), undefined);
  assert.equal(resolveKey("token"), undefined);
});

test("only voice.humor defaults to the personal file", () => {
  assert.deepEqual(
    CONFIG_KEYS.filter((k) => k.file === "personal").map((k) => k.path),
    ["voice.humor"],
  );
});

test("integers", () => {
  assert.deepEqual(parseValue(key("humor"), " 60 "), { ok: true, value: 60 });
  assert.deepEqual(parseValue(key("humor"), "0"), { ok: true, value: 0 });
  assert.deepEqual(parseValue(key("humor"), "high"), {
    ok: false,
    message: 'voice.humor: must be an integer (got "high")',
  });
  assert.equal(parseValue(key("humor"), "6.5").ok, false);
});

test("lists: commas, brackets, one item, braces kept whole", () => {
  const renderers = key("renderers");
  assert.deepEqual(parseValue(renderers, "chat, md"), { ok: true, value: ["chat", "md"] });
  assert.deepEqual(parseValue(renderers, "[chat, html]"), { ok: true, value: ["chat", "html"] });
  assert.deepEqual(parseValue(renderers, "chat"), { ok: true, value: ["chat"] });
  assert.deepEqual(parseValue(key("review.ignore"), "**/*.{ts,js}, dist/**"), {
    ok: true,
    value: ["**/*.{ts,js}", "dist/**"],
  });
});

test("stacks: auto or a list", () => {
  assert.deepEqual(parseValue(key("stacks"), "auto"), { ok: true, value: "auto" });
  assert.deepEqual(parseValue(key("stacks"), "java, react-vite"), {
    ok: true,
    value: ["java", "react-vite"],
  });
});

test("strings keep braces and colons, and are not read as YAML", () => {
  assert.deepEqual(parseValue(key("mr.titleFormat"), "{key} {type}: {summary}"), {
    ok: true,
    value: "{key} {type}: {summary}",
  });
  assert.deepEqual(parseValue(key("level"), "deep"), { ok: true, value: "deep" });
  assert.deepEqual(parseValue(key("tracker.baseUrl"), "https://x.example"), {
    ok: true,
    value: "https://x.example",
  });
});
