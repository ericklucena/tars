import assert from "node:assert/strict";
import { test } from "node:test";
import { blockMarkdown, codeBlock, escapeHtml, inlineMarkdown } from "./html.ts";

test("escape: tags, ampersands and quotes", () => {
  assert.equal(
    escapeHtml(`<script>alert(1)</script> a & "b" 'c'`),
    "&lt;script&gt;alert(1)&lt;/script&gt; a &amp; &quot;b&quot; &#39;c&#39;",
  );
  assert.equal(inlineMarkdown("<script>x</script>"), "&lt;script&gt;x&lt;/script&gt;");
});

test("code spans: plain, longer fence, padding, unmatched, nothing parsed inside", () => {
  assert.equal(inlineMarkdown("a `b` c"), "a <code>b</code> c");
  assert.equal(inlineMarkdown("``a`b``"), "<code>a`b</code>");
  assert.equal(inlineMarkdown("`` `x` ``"), "<code>`x`</code>");
  assert.equal(inlineMarkdown("`  `"), "<code>  </code>");
  assert.equal(inlineMarkdown("a ` b"), "a ` b");
  assert.equal(inlineMarkdown("`**x** <b>`"), "<code>**x** &lt;b&gt;</code>");
  assert.equal(inlineMarkdown("`a\nb`"), "<code>a b</code>");
  assert.equal(inlineMarkdown("`a` and `b`"), "<code>a</code> and <code>b</code>");
});

test("strong and emphasis", () => {
  assert.equal(inlineMarkdown("**a**"), "<strong>a</strong>");
  assert.equal(inlineMarkdown("*a*"), "<em>a</em>");
  assert.equal(inlineMarkdown("a * b * c"), "a * b * c");
  assert.equal(inlineMarkdown("snake_case_name"), "snake_case_name");
  assert.equal(inlineMarkdown("\\*x\\*"), "&#42;x&#42;");
  assert.equal(inlineMarkdown("**open"), "**open");
});

test("links and raw HTML stay literal", () => {
  assert.equal(inlineMarkdown("[a](http://x)"), "[a](http://x)");
  assert.equal(inlineMarkdown("<img src=x>"), "&lt;img src=x&gt;");
});

test("blocks: paragraphs, line breaks, empty", () => {
  assert.equal(blockMarkdown("one"), "<p>one</p>");
  assert.equal(blockMarkdown("one\n\ntwo"), "<p>one</p>\n<p>two</p>");
  assert.equal(blockMarkdown("a\nb"), "<p>a<br>\nb</p>");
  assert.equal(blockMarkdown(""), "");
});

test("code block: class only for a plain tag, content escaped", () => {
  assert.equal(codeBlock("x", ""), "<pre><code>x</code></pre>");
  assert.equal(
    codeBlock("</code>", "java"),
    '<pre><code class="language-java">&lt;/code&gt;</code></pre>',
  );
  assert.equal(codeBlock("x", '"><script>'), "<pre><code>x</code></pre>");
});
