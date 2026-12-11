import assert from "node:assert/strict";
import { test } from "node:test";
import { missingPiece } from "./evidence.ts";

const TEXT = `function total(a, b) {
    const sum = a + b;
    return sum + 1;
}
`;

test("an exact quote is found", () => {
  assert.equal(missingPiece("return sum + 1;", TEXT), undefined);
});

test("indentation and line breaks do not matter", () => {
  assert.equal(missingPiece("const   sum = a + b;\nreturn sum + 1;", TEXT), undefined);
  assert.equal(missingPiece("function total(a, b) {\n  const sum = a + b;", TEXT), undefined);
  assert.equal(missingPiece("const sum = a + b; return sum + 1;", TEXT), undefined);
});

test("a CRLF file matches LF evidence and the other way round", () => {
  assert.equal(
    missingPiece("const sum = a + b;\nreturn sum + 1;", TEXT.replace(/\n/g, "\r\n")),
    undefined,
  );
  assert.equal(missingPiece("const sum = a + b;\r\nreturn sum + 1;", TEXT), undefined);
});

test("… leaves something out", () => {
  assert.equal(missingPiece("function total … return sum + 1;", TEXT), undefined);
  assert.equal(missingPiece("…return sum + 1;…", TEXT), undefined);
});

test("the first missing piece is named", () => {
  assert.equal(
    missingPiece("const sum = a + b;\nreturn sum + 2;\nnothing", TEXT),
    "return sum + 2;",
  );
  assert.equal(missingPiece("function total … nope", TEXT), "nope");
});

test("a long missing piece is cut to 40 characters", () => {
  const long = "x".repeat(60);
  assert.equal(missingPiece(long, TEXT), `${"x".repeat(40)}…`);
  assert.equal(missingPiece("y".repeat(40), TEXT), "y".repeat(40));
});

test("case matters", () => {
  assert.equal(missingPiece("RETURN sum + 1;", TEXT), "RETURN sum + 1;");
});

test("empty pieces are skipped; evidence of nothing but … is found", () => {
  assert.equal(missingPiece("\n\nreturn sum + 1;\n   \n", TEXT), undefined);
  assert.equal(missingPiece("…  …\n…", TEXT), undefined);
  assert.equal(missingPiece("anything", ""), "anything");
});

test("a piece is matched across the file, not only a line", () => {
  assert.equal(missingPiece("{ const sum", TEXT), undefined);
});
