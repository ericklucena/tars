import assert from "node:assert/strict";
import { test } from "node:test";
import { anchorsOf, headingText, slugify } from "./slug.ts";

const slug = (raw: string, style: "github" | "gitlab" = "github") =>
  slugify(headingText(raw), style);

test("lowercases and joins words with hyphens", () => {
  assert.equal(slug("Slice 0: Foundation"), "slice-0-foundation");
  assert.equal(slug("Where does it go?"), "where-does-it-go");
});

test("removes punctuation", () => {
  assert.equal(slug("Before each release (manual)"), "before-each-release-manual");
  assert.equal(slug("Generated files: never edit by hand"), "generated-files-never-edit-by-hand");
  assert.equal(
    slug("Proposed architecture (rounds 2–3, not yet agreed)"),
    "proposed-architecture-rounds-23-not-yet-agreed",
  );
});

test("drops backticks, slashes, dots and apostrophes", () => {
  assert.equal(
    slug("The `.tars/` folder in a user's project"),
    "the-tars-folder-in-a-users-project",
  );
});

test("GitHub keeps a run of hyphens where GitLab collapses it", () => {
  assert.equal(slug("A — B", "github"), "a--b");
  assert.equal(slug("A — B", "gitlab"), "a-b");
});

test("keeps non-ASCII letters and removes emoji", () => {
  assert.equal(slug("Résumé"), "résumé");
  assert.equal(slug("Party 🎉 time", "github"), "party--time");
  assert.equal(slug("Party 🎉 time", "gitlab"), "party-time");
});

test("reduces links and emphasis to their text", () => {
  assert.equal(headingText("[link](x.md) text"), "link text");
  assert.equal(slug("[link](x.md) text"), "link-text");
  assert.equal(slug("**bold**"), "bold");
});

test("numbers repeated headings in order", () => {
  const anchors = anchorsOf(["Same", "Other", "Same", "Same"], "github");
  assert.deepEqual([...anchors], ["same", "other", "same-1", "same-2"]);
});
