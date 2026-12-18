import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanText, clip } from "./text.ts";

test("cleanText removes hidden and control characters", () => {
  assert.equal(cleanText("a\u200Bb\u2060c\uFEFFd"), "abcd");
  assert.equal(cleanText("x\u202Ey\u2066z\u2069"), "xyz");
  assert.equal(cleanText("a\u0000b\u0007c\u007Fd\u0085e"), "abcde");
});

test("cleanText keeps newlines and turns a tab into a space", () => {
  assert.equal(cleanText("a\tb\nc"), "a b\nc");
});

test("cleanText normalizes line ends, trailing spaces and blank runs", () => {
  assert.equal(cleanText("a  \r\nb\u00A0\rc\n\n\n\n\nd"), "a\nb\nc\n\nd");
});

test("cleanText trims the whole text", () => {
  assert.equal(cleanText("\n\n  hello  \n\n"), "hello");
  assert.equal(cleanText(""), "");
});

test("clip leaves a text of exactly max code points alone", () => {
  assert.deepEqual(clip("abcde", 5, "…"), { text: "abcde", clipped: false });
});

test("clip cuts one over and counts the marker", () => {
  const out = clip("abcdef", 5, "…");
  assert.deepEqual(out, { text: "abcd…", clipped: true });
  assert.equal(Array.from(out.text).length, 5);
});

test("clip does not split a character made of two UTF-16 units", () => {
  const out = clip("ab🙂🙂cd", 4, "…");
  assert.equal(out.text, "ab🙂…");
  assert.equal(Array.from(out.text).length, 4);
});

test("clip trims whitespace before the marker", () => {
  assert.equal(clip("hello   world and more", 12, " […]").text, "hello […]");
});

test("clip with a max smaller than the marker does not throw", () => {
  assert.deepEqual(clip("abcdef", 2, " […]"), { text: " [", clipped: true });
  assert.deepEqual(clip("abcdef", 0, "…"), { text: "", clipped: true });
});
