import assert from "node:assert/strict";
import { test } from "node:test";
import { globToRegExp, matchGlob } from "./glob.ts";

const yes = (glob: string, ...paths: string[]) => {
  for (const p of paths) assert.ok(matchGlob(p, glob), `${glob} should match ${p}`);
};
const no = (glob: string, ...paths: string[]) => {
  for (const p of paths) assert.ok(!matchGlob(p, glob), `${glob} should not match ${p}`);
};

test("**/dist/** matches dist at any depth, zero folders included", () => {
  yes("**/dist/**", "dist/a.js", "a/b/dist/c/d.js", "x/dist/a.js");
  no("**/dist/**", "distx/a.js", "a/mydist/b.js", "dist", "src/a.js");
});

test("**/*.lock matches at any depth, dot folders and dot files included", () => {
  yes("**/*.lock", "yarn.lock", "a/yarn.lock", ".github/x.lock", "a/.b/c.lock", "src/.env.lock");
  no("**/*.lock", "yarn.lock.bak", "lock", "a/b.locked");
});

test("a glob with no slash is not matched at any depth", () => {
  yes("*.lock", "yarn.lock");
  no("*.lock", "a/yarn.lock");
});

test("* and ? stop at /", () => {
  yes("src/*", "src/x.ts", "src/.hidden");
  no("src/*", "src/a/x.ts", "src");
  yes("src/?.ts", "src/a.ts");
  no("src/?.ts", "src/ab.ts", "src//.ts");
});

test("src/** matches what is inside, at any depth", () => {
  yes("src/**", "src/a/b.ts", "src/a.ts");
  no("src/**", "src", "srcx/a.ts", "lib/src/a.ts");
});

test("a lone ** matches any path", () => {
  yes("**", "a", "a/b/c.ts", ".x/y");
});

test("** inside a segment is two stars", () => {
  yes("a**b", "ab", "axxb");
  no("a**b", "a/b", "ax/xb");
});

test("braces are alternatives", () => {
  yes("**/*.{ts,js}", "a.ts", "src/b.js", "src/x/c.ts");
  no("**/*.{ts,js}", "a.tsx", "a.json");
  yes("{src,lib}/**", "src/a.ts", "lib/b/c.ts");
  no("{src,lib}/**", "test/a.ts");
});

test("an unclosed brace is literal", () => {
  yes("a{b", "a{b");
  no("a{b", "ab");
});

test("everything else is literal, [ and regular-expression characters included", () => {
  yes("[x].ts", "[x].ts");
  no("[x].ts", "x.ts");
  yes("a.b", "a.b");
  no("a.b", "axb");
  yes("a+b(c)$^|.ts", "a+b(c)$^|.ts");
  yes("a\\b", "a\\b");
});

test("case matters", () => {
  no("**/*.LOCK", "yarn.lock");
  yes("**/*.LOCK", "yarn.LOCK");
});

test("an empty glob matches nothing", () => {
  no("", "", "a");
  assert.equal(globToRegExp("").test(""), false);
});

test("names with spaces and non-ASCII characters", () => {
  yes("**/*.ts", "src/olá mundo.ts", "a b/ç.ts");
  yes("src/olá mundo/**", "src/olá mundo/x.ts");
});

test("the whole path must match, not a part", () => {
  no("a", "ab", "xa", "a/b");
  no("src", "src/a.ts");
});
