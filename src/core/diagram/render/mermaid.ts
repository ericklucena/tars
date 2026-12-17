import type {
  C4Diagram,
  Cardinality,
  ComponentDiagram,
  Diagram,
  ErDiagram,
  MessageStyle,
  NodeShape,
  SequenceDiagram,
  Step,
} from "../types.ts";
import { c4Function, mermaidText } from "./text.ts";

const INDENT = "  ";
const ARROWS: Record<MessageStyle, string> = { call: "->>", reply: "-->>", async: "-)" };
const BRANCH_WORD = { alt: "else", par: "and", critical: "option" } as const;
const LEFT: Record<Cardinality, string> = {
  "zero-or-one": "|o",
  "exactly-one": "||",
  "zero-or-more": "}o",
  "one-or-more": "}|",
};
const RIGHT: Record<Cardinality, string> = {
  "zero-or-one": "o|",
  "exactly-one": "||",
  "zero-or-more": "o{",
  "one-or-more": "|{",
};

/**
 * An ER attribute type as Mermaid parses it. The schema takes the type as the code writes it
 * (`DECIMAL(12, 2)`, `List<String>`); Mermaid refuses spaces and `<` `>` there. Checked with
 * Mermaid's CLI 12.2.0: `,`, `.`, `~` (drawn as `<` `>`) and a final `?` parse, though the
 * documentation lists only letters, digits, `-`, `_`, parentheses and square brackets.
 */
export function erType(type: string): string {
  return type
    .replace(/\s+/g, " ")
    .trim()
    .replace(/ ?([()[\],<>]) ?/g, "$1")
    .replace(/[<>]/g, "~")
    .replace(/ /g, "_");
}

/** Ids the renderer makes: `p1`, `p2`, … in declaration order. */
function ids(prefix: string, names: string[]): Map<string, string> {
  return new Map(names.map((name, i) => [name, `${prefix}${i + 1}`]));
}
const at = (map: Map<string, string>, name: string): string => map.get(name) ?? name;
const quote = (text: string): string => `"${text}"`;

function sequence(d: SequenceDiagram): string[] {
  const p = ids(
    "p",
    d.participants.map((x) => x.id),
  );
  const out = ["sequenceDiagram"];
  for (const x of d.participants) {
    out.push(
      `${INDENT}${x.actor ? "actor" : "participant"} ${at(p, x.id)} as ${mermaidText(x.label)}`,
    );
  }
  const steps = (list: Step[], depth: number): void => {
    const pad = INDENT.repeat(depth);
    for (const s of list) {
      if ("message" in s) {
        const m = s.message;
        out.push(`${pad}${at(p, m.from)}${ARROWS[m.style]}${at(p, m.to)}: ${mermaidText(m.text)}`);
      } else if ("note" in s) {
        const over = s.note.over.map((x) => at(p, x)).join(",");
        out.push(`${pad}Note over ${over}: ${mermaidText(s.note.text)}`);
      } else {
        const b = s.block;
        out.push(`${pad}${b.type} ${mermaidText(b.label)}`);
        steps(b.steps, depth + 1);
        for (const br of b.branches ?? []) {
          const word = BRANCH_WORD[b.type as keyof typeof BRANCH_WORD];
          out.push(`${pad}${word} ${mermaidText(br.label)}`);
          steps(br.steps, depth + 1);
        }
        out.push(`${pad}end`);
      }
    }
  };
  steps(d.steps, 1);
  return out;
}

function nodeText(shape: NodeShape, label: string): string {
  const t = quote(mermaidText(label));
  return shape === "store" ? `[(${t})]` : shape === "external" ? `([${t}])` : `[${t}]`;
}

function component(d: ComponentDiagram): string[] {
  const groups = d.groups ?? [];
  const g = ids(
    "g",
    groups.map((x) => x.id),
  );
  const n = ids(
    "n",
    d.nodes.map((x) => x.id),
  );
  const out = [`flowchart ${d.direction ?? "LR"}`];
  const node = (x: ComponentDiagram["nodes"][number], depth: number): string =>
    `${INDENT.repeat(depth)}${at(n, x.id)}${nodeText(x.shape, x.label)}`;
  for (const grp of groups) {
    out.push(`${INDENT}subgraph ${at(g, grp.id)} [${quote(mermaidText(grp.label))}]`);
    for (const x of d.nodes.filter((y) => y.group === grp.id)) out.push(node(x, 2));
    out.push(`${INDENT}end`);
  }
  for (const x of d.nodes.filter((y) => y.group === undefined)) out.push(node(x, 1));
  for (const e of d.edges) {
    const arrow = e.style === "dotted" ? "-.->" : "-->";
    const label = e.label === undefined ? "" : `|${quote(mermaidText(e.label))}|`;
    out.push(`${INDENT}${at(n, e.from)} ${arrow}${label} ${at(n, e.to)}`);
  }
  return out;
}

const C4_KEYWORD = {
  context: "C4Context",
  container: "C4Container",
  component: "C4Component",
} as const;

function c4(d: C4Diagram): string[] {
  const boundaries = d.boundaries ?? [];
  const b = ids(
    "b",
    boundaries.map((x) => x.id),
  );
  const e = ids(
    "e",
    d.elements.map((x) => x.id),
  );
  const out: string[] = [C4_KEYWORD[d.level]];
  const element = (x: C4Diagram["elements"][number], depth: number): string => {
    const fn = c4Function(x.type, x.store, x.external ?? false) ?? "";
    const args = [at(e, x.id), quote(x.label)];
    if (x.type === "container" || x.type === "component") {
      if (x.technology !== undefined || x.description !== undefined)
        args.push(quote(x.technology ?? ""));
    }
    if (x.description !== undefined) args.push(quote(x.description));
    return `${INDENT.repeat(depth)}${fn}(${args.join(", ")})`;
  };
  for (const bd of boundaries) {
    out.push(`${INDENT}Boundary(${at(b, bd.id)}, ${quote(bd.label)}) {`);
    for (const x of d.elements.filter((y) => y.boundary === bd.id)) out.push(element(x, 2));
    out.push(`${INDENT}}`);
  }
  for (const x of d.elements.filter((y) => y.boundary === undefined)) out.push(element(x, 1));
  for (const r of d.relations) {
    const args = [at(e, r.from), at(e, r.to), quote(r.label)];
    if (r.technology !== undefined) args.push(quote(r.technology));
    out.push(`${INDENT}Rel(${args.join(", ")})`);
  }
  return out;
}

function er(d: ErDiagram): string[] {
  const t = ids(
    "t",
    d.entities.map((x) => x.id),
  );
  const out = ["erDiagram"];
  for (const x of d.entities) {
    if (x.attributes.length === 0) {
      out.push(`${INDENT}${at(t, x.id)}[${quote(x.label)}]`);
      continue;
    }
    out.push(`${INDENT}${at(t, x.id)}[${quote(x.label)}] {`);
    for (const a of x.attributes) {
      const parts = [erType(a.type), a.name];
      if (a.keys) parts.push(a.keys.join(", "));
      if (a.comment !== undefined) parts.push(quote(a.comment));
      out.push(`${INDENT}${INDENT}${parts.join(" ")}`);
    }
    out.push(`${INDENT}}`);
  }
  for (const r of d.relationships) {
    const line = r.identifying ? "--" : "..";
    out.push(
      `${INDENT}${at(t, r.from)} ${LEFT[r.fromCardinality]}${line}${RIGHT[r.toCardinality]} ${at(t, r.to)} : ${quote(r.label)}`,
    );
  }
  return out;
}

/**
 * The Mermaid source of a diagram that passed its schema and `checkDiagram`: no fence, no title,
 * LF line ends, one final newline. Every name in it is made here; the model's ids stay in the
 * definition.
 */
export function renderMermaid(d: Diagram): string {
  const lines =
    d.kind === "sequence"
      ? sequence(d)
      : d.kind === "component"
        ? component(d)
        : d.kind === "c4"
          ? c4(d)
          : er(d);
  return `${lines.join("\n")}\n`;
}
