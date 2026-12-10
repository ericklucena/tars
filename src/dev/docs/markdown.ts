export interface Located {
  text: string;
  /** 1-based line number. */
  line: number;
}

export interface MarkdownFacts {
  /** Raw link targets, without angle brackets or title. */
  links: Located[];
  /** Raw ATX heading text, closing `#` run removed. */
  headings: Located[];
  /** Inline code spans, trimmed. */
  codeSpans: Located[];
}

const FENCE_OPEN = /^\s*(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE = /^\s*(`{3,}|~{3,})\s*$/;
const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const REFERENCE = /^ {0,3}\[[^\]]+\]:[ \t]*(<[^>]*>|\S+)/;
const INLINE_LINK = /!?\[[^\]]*\]\([ \t]*(<[^>]*>|[^)\s]*)(?:[ \t]+(?:"[^"]*"|'[^']*'))?[ \t]*\)/g;
const CODE_SPAN = /(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g;

function unwrap(target: string): string {
  return target.startsWith("<") && target.endsWith(">") ? target.slice(1, -1) : target;
}

export function readMarkdown(source: string): MarkdownFacts {
  const facts: MarkdownFacts = { links: [], headings: [], codeSpans: [] };
  const lines = source.split(/\r?\n/);
  let fence: { char: string; length: number } | undefined;

  for (const [index, line] of lines.entries()) {
    const lineNumber = index + 1;

    if (fence) {
      const close = FENCE_CLOSE.exec(line)?.[1];
      if (close?.startsWith(fence.char) && close.length >= fence.length) fence = undefined;
      continue;
    }
    const open = FENCE_OPEN.exec(line);
    const marker = open?.[1];
    if (marker && !(marker.startsWith("`") && (open?.[2] ?? "").includes("`"))) {
      fence = { char: marker.charAt(0), length: marker.length };
      continue;
    }

    const heading = HEADING.exec(line)?.[2];
    if (heading) facts.headings.push({ text: heading, line: lineNumber });

    const stripped = line.replace(CODE_SPAN, (whole, _ticks: string, inner: string) => {
      facts.codeSpans.push({ text: inner.trim(), line: lineNumber });
      return " ".repeat(whole.length);
    });

    for (const match of stripped.matchAll(INLINE_LINK)) {
      facts.links.push({ text: unwrap(match[1] ?? ""), line: lineNumber });
    }
    const reference = REFERENCE.exec(stripped)?.[1];
    if (reference) facts.links.push({ text: unwrap(reference), line: lineNumber });
  }
  return facts;
}
