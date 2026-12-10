import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeConfig } from "./merge.ts";
import { DEFAULT_CONFIG } from "./types.ts";

test("neither file: defaults, every origin default", () => {
  const { config, origin } = mergeConfig(undefined, undefined);
  assert.deepEqual(config, DEFAULT_CONFIG);
  assert.ok(Object.values(origin).every((o) => o === "default"));
  assert.equal(origin["voice.humor"], "default");
});

test("personal only and project only", () => {
  assert.equal(mergeConfig({ voice: { humor: 10 } }, undefined).config.voice.humor, 10);
  assert.equal(mergeConfig({ voice: { humor: 10 } }, undefined).origin["voice.humor"], "personal");
  assert.equal(mergeConfig(undefined, { voice: { humor: 70 } }).origin["voice.humor"], "project");
});

test("nested partial: each key comes from the highest layer that sets it", () => {
  const { config, origin } = mergeConfig(
    { voice: { humor: 10 }, review: { defaultLevel: "quick" } },
    { review: { defaultLevel: "deep" } },
  );
  assert.equal(config.voice.humor, 10);
  assert.equal(config.review.defaultLevel, "deep");
  assert.deepEqual(config.review.renderers, ["chat", "md"]);
  assert.equal(origin["voice.humor"], "personal");
  assert.equal(origin["review.defaultLevel"], "project");
  assert.equal(origin["review.renderers"], "default");
});

test("lists are replaced, never joined", () => {
  const { config, origin } = mergeConfig(
    { review: { ignore: ["a"] } },
    { review: { ignore: ["b"] } },
  );
  assert.deepEqual(config.review.ignore, ["b"]);
  assert.equal(origin["review.ignore"], "project");
});

test("project stacks list replaces personal auto", () => {
  assert.deepEqual(mergeConfig({ stacks: "auto" }, { stacks: ["a"] }).config.stacks, ["a"]);
});

test("unset optional URLs are omitted", () => {
  const { config, origin } = mergeConfig(undefined, undefined);
  assert.ok(!("url" in config.vcs));
  assert.ok(!("vcs.url" in origin));
});

test("the defaults are not shared with the result", () => {
  const { config } = mergeConfig(undefined, undefined);
  config.review.ignore.push("x");
  assert.ok(!DEFAULT_CONFIG.review.ignore.includes("x"));
});
