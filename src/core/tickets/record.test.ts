import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildTicketRecord } from "./record.ts";
import type { TicketInput, TicketRecord } from "./types.ts";
import { validateTicketRecord } from "./validate.ts";

const vector = (name: string): TicketRecord =>
  JSON.parse(readFileSync(`src/core/tickets/vectors/${name}.json`, "utf8"));

const ctx = { now: new Date(2026, 11, 18, 10, 30, 0), version: "0.2.0" };

const input: TicketInput = {
  key: "ABC-123",
  url: "https://example.invalid/browse/ABC-123",
  summary: "Add discount code at checkout",
  issueType: "Story",
  status: "In Progress",
  labels: ["checkout", "pricing"],
  descriptionText:
    "Users can enter a discount code at checkout.\n\n- Code is validated\n- Invalid code shows an error",
};

const build = (over: Partial<TicketInput> = {}): TicketRecord =>
  buildTicketRecord({ ...input, ...over }, ctx);

const points = (s: string): number => Array.from(s).length;

test("a normal input gives the full vector, apart from the local time", () => {
  const out = build();
  assert.deepEqual({ ...out, fetchedAt: "T" }, { ...vector("full"), fetchedAt: "T" });
  assert.match(out.fetchedAt, /^2026-12-18T10:30:00[+-]\d\d:\d\d$/);
});

test("a summary of 300 is kept and 301 is cut to 300 ending with an ellipsis", () => {
  assert.equal(build({ summary: "a".repeat(300) }).summary, "a".repeat(300));
  const cut = build({ summary: "a".repeat(301) }).summary;
  assert.equal(points(cut), 300);
  assert.ok(cut.endsWith("…"));
});

test("a summary is one line", () => {
  assert.equal(build({ summary: "one\n  two\r\nthree" }).summary, "one two three");
});

test("25 labels give 20, empty and repeated ones are dropped", () => {
  const many = Array.from({ length: 25 }, (_, i) => `l${i}`);
  assert.deepEqual(build({ labels: many }).labels, many.slice(0, 20));
  assert.deepEqual(build({ labels: ["a", "", "  ", "a", "b"] }).labels, ["a", "b"]);
});

test("a label of 61 characters is cut to 60", () => {
  const [label] = build({ labels: ["x".repeat(61)] }).labels;
  assert.equal(points(label ?? ""), 60);
});

test("a description of 6000 is whole and 6001 is cut with the marker inside the bound", () => {
  const whole = build({ descriptionText: "a".repeat(6000) });
  assert.equal(whole.description.length, 6000);
  assert.equal(whole.truncated, false);
  const edge = build({ descriptionText: "a".repeat(6001) });
  assert.equal(edge.truncated, true);
  assert.equal(edge.description, `${"a".repeat(5996)} […]`);
  const cut = build({ descriptionText: `${"word ".repeat(1300)}end` });
  assert.equal(cut.truncated, true);
  assert.ok(points(cut.description) <= 6000);
  assert.ok(cut.description.endsWith(" […]"));
});

test("an empty status or issue type becomes unknown", () => {
  const out = build({ status: " \n ", issueType: "" });
  assert.equal(out.status, "unknown");
  assert.equal(out.issueType, "unknown");
});

test("a key with hidden characters is cleaned and a long one is bounded, not refused", () => {
  assert.equal(build({ key: "AB\u200BC-1\u202E23" }).key, "ABC-123");
  assert.equal(points(build({ key: "K".repeat(80) }).key), 50);
});

test("a null url is kept and the minimal vector validates", () => {
  assert.equal(build({ url: null }).url, null);
  assert.deepEqual(validateTicketRecord(vector("minimal")), []);
});

test("hidden characters never reach the record", () => {
  const out = build({ summary: "pa\u200Bss", descriptionText: "ig\u202Enore" });
  assert.equal(out.summary, "pass");
  assert.equal(out.description, "ignore");
});

test("whatever the input, the record validates", () => {
  for (const over of [{}, { summary: "" }, { labels: [] }, { descriptionText: "" }]) {
    assert.deepEqual(validateTicketRecord(build(over)), []);
  }
});

test("the acceptance field is cleaned, kept apart from the description, and empty without one", () => {
  assert.equal(build().acceptance, "");
  const out = build({ acceptanceText: "  All tests moved\u200b  \n" });
  assert.equal(out.acceptance, "All tests moved");
  assert.equal(out.description, build().description);
  assert.deepEqual(validateTicketRecord(out), []);
});

test("acceptance criteria of 6001 are cut with the marker inside the bound and set truncated", () => {
  const out = build({ acceptanceText: "a".repeat(6001) });
  assert.equal(out.acceptance?.length, 6000);
  assert.ok(out.acceptance?.endsWith(" […]"));
  assert.equal(out.truncated, true);
});
