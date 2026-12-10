import assert from "node:assert/strict";
import { test } from "node:test";
import { editConfigText } from "./edit.ts";

test("a missing file becomes just the key", () => {
  const e = editConfigText(null, ["voice", "humor"], 60);
  assert.deepEqual(e, { text: "voice:\n  humor: 60\n", previous: undefined, changed: true });
});

test("an empty file and a comment-only file", () => {
  assert.equal(editConfigText("", ["voice", "humor"], 60).text, "voice:\n  humor: 60\n");
  const e = editConfigText("# my settings\n", ["voice", "humor"], 60);
  assert.match(e.text, /^# my settings\n/);
  assert.match(e.text, /voice:\n {2}humor: 60\n$/);
});

test("comments, order and other keys stay; the value's own comment too", () => {
  const before =
    "# top\nreview:\n  defaultLevel: deep # team choice\nvoice:\n  humor: 30 # taste\nstacks: auto\n";
  const e = editConfigText(before, ["voice", "humor"], 60);
  assert.equal(
    e.text,
    "# top\nreview:\n  defaultLevel: deep # team choice\nvoice:\n  humor: 60 # taste\nstacks: auto\n",
  );
  assert.equal(e.previous, 30);
});

test("nested maps are created next to existing keys", () => {
  const e = editConfigText("voice:\n  humor: 30\n", ["review", "defaultLevel"], "deep");
  assert.equal(e.text, "voice:\n  humor: 30\nreview:\n  defaultLevel: deep\n");
});

test("lists are written in flow style; text with braces and a colon is quoted", () => {
  assert.equal(
    editConfigText("", ["review", "renderers"], ["chat", "md"]).text,
    "review:\n  renderers: [chat, md]\n",
  );
  const e = editConfigText("", ["mr", "titleFormat"], "{key} {type}: {summary}");
  assert.equal(e.text, 'mr:\n  titleFormat: "{key} {type}: {summary}"\n');
});

test("a list replaced by a scalar, and the old list as previous", () => {
  const e = editConfigText("stacks: [java]\n", ["stacks"], "auto");
  assert.equal(e.text, "stacks: auto\n");
  assert.deepEqual(e.previous, ["java"]);
});

test("the same value changes nothing", () => {
  const before = "voice:\n  humor: 60  # keep\n";
  const e = editConfigText(before, ["voice", "humor"], 60);
  assert.deepEqual(e, { text: before, previous: 60, changed: false });
  assert.equal(editConfigText("stacks: [a, b]\n", ["stacks"], ["a", "b"]).changed, false);
});

test("unset removes the key and a parent left empty, keeping siblings", () => {
  const e = editConfigText(
    "vcs:\n  url: http://x\ntracker:\n  baseUrl: http://y\n",
    ["vcs", "url"],
    undefined,
  );
  assert.equal(e.text, "tracker:\n  baseUrl: http://y\n");
  assert.equal(e.previous, "http://x");
  const two = editConfigText(
    "tracker:\n  type: jira\n  baseUrl: http://y\n",
    ["tracker", "baseUrl"],
    undefined,
  );
  assert.equal(two.text, "tracker:\n  type: jira\n");
});

test("unset of the only key leaves an empty file, or just the header comment", () => {
  assert.equal(editConfigText("voice:\n  humor: 30\n", ["voice", "humor"], undefined).text, "");
  assert.equal(
    editConfigText("# header\n\nvoice:\n  humor: 30\n", ["voice", "humor"], undefined).text,
    "# header\n",
  );
});

test("unset of an absent key or a missing file changes nothing", () => {
  assert.equal(editConfigText("stacks: auto\n", ["voice", "humor"], undefined).changed, false);
  assert.deepEqual(editConfigText(null, ["voice", "humor"], undefined), {
    text: "",
    previous: undefined,
    changed: false,
  });
});
