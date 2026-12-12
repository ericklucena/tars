import { readFile, realpath, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { type DraftProblem, lineCount } from "../review/check.ts";
import type { Diagram, SourceRef } from "./types.ts";

/** An item of the diagram that says where it is in the code. */
export interface SourcedItem {
  /** Path in the diagram, `participants[2]`. */
  path: string;
  label: string;
  source: SourceRef;
}

/** Every item with a `source`, in diagram order: the sequence's participants, a component's groups then nodes, and so on. */
export function sourcesOf(d: Diagram): SourcedItem[] {
  const lists: { name: string; items: { label: string; source?: SourceRef }[] }[] =
    d.kind === "sequence"
      ? [{ name: "participants", items: d.participants }]
      : d.kind === "component"
        ? [
            { name: "groups", items: d.groups ?? [] },
            { name: "nodes", items: d.nodes },
          ]
        : d.kind === "c4"
          ? [
              { name: "boundaries", items: d.boundaries ?? [] },
              { name: "elements", items: d.elements },
            ]
          : [{ name: "entities", items: d.entities }];
  const out: SourcedItem[] = [];
  for (const { name, items } of lists) {
    for (const [i, item] of items.entries()) {
      if (item.source) out.push({ path: `${name}[${i}]`, label: item.label, source: item.source });
    }
  }
  return out;
}

/** The files a diagram cites, each once, sorted. */
export function sourceFiles(d: Diagram): string[] {
  return [...new Set(sourcesOf(d).map((s) => s.source.file))].sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
}

type Read = { text: string } | { problem: string };

/** What a cited file is: read only when its real path is a file inside the project and outside `.tars/`. */
async function read(root: string, file: string): Promise<Read> {
  const top = await realpath(root);
  const real = await realpath(resolve(root, file)).catch(() => null);
  if (real === null) return { problem: `${file} does not exist` };
  if (!real.startsWith(top + sep)) return { problem: `${file} is outside the project` };
  if (real.startsWith(resolve(top, ".tars") + sep)) {
    return { problem: `${file} is TARS output, not code` };
  }
  if (!(await stat(real)).isFile()) return { problem: `${file} is not a file` };
  return { text: await readFile(real, "utf8") };
}

/**
 * The checks on cited files: each is inside the project and exists, and its lines are in it. A
 * file cited twice is read once. Paths are the caller's, so a diagram and a document can share
 * this.
 */
export async function checkSourceRefs(
  items: { path: string; source: SourceRef }[],
  root: string,
): Promise<DraftProblem[]> {
  const files = new Map<string, Promise<Read>>();
  const out: DraftProblem[] = [];
  for (const { path, source } of items) {
    let pending = files.get(source.file);
    if (!pending) {
      pending = read(root, source.file);
      files.set(source.file, pending);
    }
    const r = await pending;
    if ("problem" in r) {
      out.push({ path: `${path}.source.file`, message: r.problem });
    } else if (source.endLine !== undefined && source.startLine !== undefined) {
      const total = lineCount(r.text);
      if (source.startLine <= source.endLine && source.endLine > total) {
        out.push({
          path: `${path}.source`,
          message: `endLine ${source.endLine} is past the end of ${source.file} (${total} lines)`,
        });
      }
    }
  }
  return out;
}

/**
 * The checks on the files a diagram cites, on a diagram that passed its schema and
 * `checkDiagram`: at least one item has a source, then `checkSourceRefs`. Paths are relative to
 * the diagram.
 */
export async function checkDiagramSources(d: Diagram, root: string): Promise<DraftProblem[]> {
  const items = sourcesOf(d);
  if (items.length === 0) {
    return [
      { path: "", message: "no item says where it is in the code; give at least one a source" },
    ];
  }
  return checkSourceRefs(items, root);
}
