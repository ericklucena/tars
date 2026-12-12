/** Text for HTML: `& < > " '` become entities. */
export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const ESC_OPEN = "";
const ESC_CLOSE = "";

/** Text outside code spans: escaped, with `\*`-style escapes kept literal, then `**` and `*`. */
function plainText(text: string): string {
  const kept = text
    .replaceAll(ESC_OPEN, "")
    .replaceAll(ESC_CLOSE, "")
    .replace(/\\([!-/:-@[-`{-~])/g, (_, c: string) => `${ESC_OPEN}${c.charCodeAt(0)}${ESC_CLOSE}`);
  return escapeHtml(kept)
    .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(?=[^\s*])(.+?)(?<=[^\s*])\*/g, "<em>$1</em>")
    .replace(new RegExp(`${ESC_OPEN}(\\d+)${ESC_CLOSE}`, "g"), (_, n: string) => `&#${n};`);
}

/** The body of a code span: line breaks are spaces; one space is stripped from both ends. */
function spanText(text: string): string {
  const t = text.replaceAll("\n", " ");
  return t.length > 2 && t.startsWith(" ") && t.endsWith(" ") && t.trim() !== ""
    ? t.slice(1, -1)
    : t;
}

/**
 * The model's inline Markdown as HTML, a small subset: code spans (CommonMark rules), `**strong**`,
 * `*emphasis*` and backslash escapes. Everything else, links and raw HTML included, is literal
 * text. Always escaped first, so the result holds only the tags written here.
 */
export function inlineMarkdown(text: string): string {
  let out = "";
  let plain = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] === "\\" && i + 1 < text.length) {
      plain += text.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (text[i] !== "`") {
      plain += text[i];
      i++;
      continue;
    }
    let n = 0;
    while (text[i + n] === "`") n++;
    const run = "`".repeat(n);
    let close = -1;
    for (let j = i + n; j < text.length; ) {
      if (text[j] !== "`") {
        j++;
        continue;
      }
      let m = 0;
      while (text[j + m] === "`") m++;
      if (m === n) {
        close = j;
        break;
      }
      j += m;
    }
    if (close < 0) {
      plain += run;
      i += n;
      continue;
    }
    out += `${plainText(plain)}<code>${escapeHtml(spanText(text.slice(i + n, close)))}</code>`;
    plain = "";
    i = close + n;
  }
  return out + plainText(plain);
}

/** Block Markdown as HTML: a blank line starts a paragraph, a single line break is `<br>`. */
export function blockMarkdown(text: string): string {
  return text
    .split(/\n[ \t]*\n/)
    .map((p) => p.trim())
    .filter((p) => p !== "")
    .map((p) => `<p>${p.split("\n").map(inlineMarkdown).join("<br>\n")}</p>`)
    .join("\n");
}

/** Code as a block, escaped only. `lang` (letters and digits, from `fenceLang`) is the class. */
export function codeBlock(text: string, lang = ""): string {
  const cls = /^[a-z0-9]+$/.test(lang) ? ` class="language-${lang}"` : "";
  return `<pre><code${cls}>${escapeHtml(text)}</code></pre>`;
}
