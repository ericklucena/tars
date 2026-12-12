import type { DraftProblem } from "../review/check.ts";
import { c4Function } from "./render/text.ts";
import { countSteps } from "./render/words.ts";
import type { C4Level, C4Type, Diagram, SourceRef, Step } from "./types.ts";

export const MAX_DEPTH = 3;
export const MAX_STEPS = 150;

const ALLOWED: Record<C4Level, C4Type[]> = {
  context: ["person", "system"],
  container: ["person", "system", "container"],
  component: ["person", "system", "container", "component"],
};
const BRANCHING = ["alt", "par", "critical"];

/** Collects problems in document order. */
class Problems {
  readonly list: DraftProblem[] = [];
  private seen = new Set<string>();

  add(path: string, message: string): void {
    this.list.push({ path, message });
  }

  /** An id may be declared once in the whole diagram. */
  declare(id: string, path: string): void {
    if (this.seen.has(id)) this.add(path, `id ${id} is used twice`);
    this.seen.add(id);
  }

  source(source: SourceRef | undefined, path: string): void {
    if (
      source?.startLine !== undefined &&
      source.endLine !== undefined &&
      source.startLine > source.endLine
    ) {
      this.add(path, `startLine ${source.startLine} is after endLine ${source.endLine}`);
    }
  }

  /** A reference must name something declared, of the right sort. */
  ref(known: Set<string>, id: string, sort: string, path: string): void {
    if (!known.has(id)) this.add(path, `no ${sort} ${id}`);
  }
}

function sequence(d: Extract<Diagram, { kind: "sequence" }>, p: Problems): void {
  const known = new Set(d.participants.map((x) => x.id));
  for (const [i, x] of d.participants.entries()) {
    p.declare(x.id, `participants[${i}].id`);
    p.source(x.source, `participants[${i}].source`);
  }
  const walk = (steps: Step[], at: string, depth: number): void => {
    for (const [i, s] of steps.entries()) {
      const here = `${at}[${i}]`;
      if ("message" in s) {
        p.ref(known, s.message.from, "participant", `${here}.message.from`);
        p.ref(known, s.message.to, "participant", `${here}.message.to`);
      } else if ("note" in s) {
        for (const [k, id] of s.note.over.entries()) {
          p.ref(known, id, "participant", `${here}.note.over[${k}]`);
        }
        const [a, b] = s.note.over;
        if (b !== undefined && a === b)
          p.add(`${here}.note.over`, "note over the same participant twice");
      } else {
        const b = s.block;
        if (depth === MAX_DEPTH) {
          p.add(`${here}.block`, `blocks nested more than ${MAX_DEPTH} deep`);
        }
        if (b.branches && !BRANCHING.includes(b.type)) {
          p.add(`${here}.block.branches`, `a ${b.type} block has no branches`);
        }
        walk(b.steps, `${here}.block.steps`, depth + 1);
        for (const [j, br] of (b.branches ?? []).entries()) {
          walk(br.steps, `${here}.block.branches[${j}].steps`, depth + 1);
        }
      }
    }
  };
  walk(d.steps, "steps", 0);
  const count = countSteps(d.steps);
  if (count > MAX_STEPS) p.add("steps", `${count} steps; at most ${MAX_STEPS}`);
}

function component(d: Extract<Diagram, { kind: "component" }>, p: Problems): void {
  const groups = d.groups ?? [];
  const groupIds = new Set(groups.map((x) => x.id));
  const nodeIds = new Set(d.nodes.map((x) => x.id));
  for (const [i, x] of groups.entries()) {
    p.declare(x.id, `groups[${i}].id`);
    p.source(x.source, `groups[${i}].source`);
    if (!d.nodes.some((n) => n.group === x.id)) p.add(`groups[${i}]`, `group ${x.id} is empty`);
  }
  for (const [i, x] of d.nodes.entries()) {
    p.declare(x.id, `nodes[${i}].id`);
    p.source(x.source, `nodes[${i}].source`);
    if (x.group !== undefined) p.ref(groupIds, x.group, "group", `nodes[${i}].group`);
  }
  for (const [i, e] of d.edges.entries()) {
    p.ref(nodeIds, e.from, "node", `edges[${i}].from`);
    p.ref(nodeIds, e.to, "node", `edges[${i}].to`);
  }
}

function c4(d: Extract<Diagram, { kind: "c4" }>, p: Problems): void {
  const boundaries = d.boundaries ?? [];
  const boundaryIds = new Set(boundaries.map((x) => x.id));
  const elementIds = new Set(d.elements.map((x) => x.id));
  for (const [i, x] of boundaries.entries()) {
    p.declare(x.id, `boundaries[${i}].id`);
    p.source(x.source, `boundaries[${i}].source`);
    if (!d.elements.some((e) => e.boundary === x.id))
      p.add(`boundaries[${i}]`, `boundary ${x.id} is empty`);
  }
  for (const [i, x] of d.elements.entries()) {
    const at = `elements[${i}]`;
    p.declare(x.id, `${at}.id`);
    p.source(x.source, `${at}.source`);
    if (!ALLOWED[d.level].includes(x.type)) {
      p.add(`${at}.type`, `a ${x.type} does not belong in a ${d.level} diagram`);
    }
    if (x.store !== undefined && c4Function(x.type, x.store, false) === undefined) {
      p.add(`${at}.store`, `${x.type} has no ${x.store} form`);
    }
    if (x.technology !== undefined && (x.type === "person" || x.type === "system")) {
      p.add(`${at}.technology`, `a ${x.type} has no technology`);
    }
    if (x.boundary !== undefined) p.ref(boundaryIds, x.boundary, "boundary", `${at}.boundary`);
  }
  for (const [i, r] of d.relations.entries()) {
    p.ref(elementIds, r.from, "element", `relations[${i}].from`);
    p.ref(elementIds, r.to, "element", `relations[${i}].to`);
  }
}

function er(d: Extract<Diagram, { kind: "er" }>, p: Problems): void {
  const entityIds = new Set(d.entities.map((x) => x.id));
  for (const [i, x] of d.entities.entries()) {
    p.declare(x.id, `entities[${i}].id`);
    p.source(x.source, `entities[${i}].source`);
  }
  for (const [i, r] of d.relationships.entries()) {
    p.ref(entityIds, r.from, "entity", `relationships[${i}].from`);
    p.ref(entityIds, r.to, "entity", `relationships[${i}].to`);
  }
}

/**
 * The checks a schema cannot express, on a diagram that passed it. Problems come in document
 * order; the script prints each as `draft: <path>: <message>`.
 */
export function checkDiagram(d: Diagram): DraftProblem[] {
  const p = new Problems();
  if (d.kind === "sequence") sequence(d, p);
  else if (d.kind === "component") component(d, p);
  else if (d.kind === "c4") c4(d, p);
  else er(d, p);
  return p.list;
}
