import { isCollection, isMap, isScalar, isSeq, parseDocument } from "yaml";

export interface Edit {
  /** The file text after the edit. */
  text: string;
  /** The value the file had at the path (`undefined` when none). */
  previous: unknown;
  changed: boolean;
}

const OUT = { flowCollectionPadding: false };

/** A comment as the lines it was written as. */
const commentLines = (comment: string): string =>
  `${comment
    .split("\n")
    .map((line) => `#${line}`)
    .join("\n")}\n`;

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Sets (or, with `undefined`, removes) the value at `path` in a YAML config file's text, keeping
 * comments, order and the other keys. `text` must be valid YAML; `null` is a file that does not
 * exist yet. Parents left empty by a removal are removed too.
 */
export function editConfigText(text: string | null, path: string[], value: unknown): Edit {
  const source = text ?? "";
  const doc = parseDocument(source, { version: "1.2" });
  const found = doc.getIn(path);
  const previous = isCollection(found) ? found.toJSON() : found;

  if (value === undefined) {
    if (previous === undefined) return { text: source, previous, changed: false };
    doc.deleteIn(path);
    for (let n = path.length - 1; n > 0; n--) {
      const parent = doc.getIn(path.slice(0, n), true);
      if (isMap(parent) && parent.items.length === 0) doc.deleteIn(path.slice(0, n));
      else break;
    }
    const root = doc.contents;
    if (isMap(root) && root.items.length === 0) {
      const top = doc.commentBefore ?? root.commentBefore;
      return { text: top ? commentLines(top) : "", previous, changed: true };
    }
    return { text: doc.toString(OUT), previous, changed: true };
  }

  if (same(previous, value)) return { text: source, previous, changed: false };
  const existing = doc.getIn(path, true);
  if (isScalar(existing) && !Array.isArray(value) && typeof value !== "object") {
    existing.value = value; // keeps the value's own comment
  } else {
    const node = doc.createNode(value);
    if (isSeq(node)) node.flow = true;
    doc.setIn(path, node);
  }
  return { text: doc.toString(OUT), previous, changed: true };
}
