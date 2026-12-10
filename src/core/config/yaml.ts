import { isMap, isPair, isScalar, LineCounter, parseAllDocuments } from "yaml";

export type YamlPath = (string | number)[];

export type YamlResult =
  | {
      ok: true;
      /** `undefined` for an empty or comment-only file. */
      value: unknown;
      /** 1-based line of the value at `path`, or of its key when `atKey` is set. */
      lineOf(path: YamlPath, atKey?: boolean): number;
    }
  | { ok: false; problems: { line: number; message: string }[] };

export function readYaml(text: string): YamlResult {
  const lineCounter = new LineCounter();
  const docs = parseAllDocuments(text, { lineCounter, uniqueKeys: true, version: "1.2" });
  const problems: { line: number; message: string }[] = [];
  for (const doc of docs) {
    for (const err of [...doc.errors]) {
      const line = err.linePos?.[0].line ?? 1;
      problems.push({ line, message: `YAML: ${err.message.split("\n")[0]}` });
    }
  }
  const real = docs.filter((d) => d.contents !== null || d.errors.length > 0);
  if (real.length > 1 && problems.length === 0) {
    const second = real[1]?.range?.[0] ?? 0;
    problems.push({
      line: lineCounter.linePos(second).line,
      message: "YAML: only one document allowed",
    });
  }
  if (problems.length > 0) return { ok: false, problems };

  const doc = real[0];
  if (!doc) return { ok: true, value: undefined, lineOf: () => 1 };

  const lineAt = (offset: number | undefined): number =>
    offset === undefined ? 1 : lineCounter.linePos(offset).line;

  const lineOf = (path: YamlPath, atKey = false): number => {
    if (atKey && path.length > 0) {
      const parent = doc.getIn(path.slice(0, -1), true);
      if (isMap(parent)) {
        const last = path[path.length - 1];
        for (const item of parent.items) {
          if (isPair(item) && isScalar(item.key) && String(item.key.value) === String(last)) {
            return lineAt(item.key.range?.[0]);
          }
        }
      }
    }
    for (let n = path.length; n >= 0; n--) {
      const node = doc.getIn(path.slice(0, n), true);
      if (node && typeof node === "object" && "range" in node) {
        return lineAt((node as { range?: [number, number, number] | null }).range?.[0]);
      }
    }
    return 1;
  };
  return { ok: true, value: doc.toJS(), lineOf };
}
