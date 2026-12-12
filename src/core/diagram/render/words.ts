import { plural } from "../../review/render/words.ts";
import type { Diagram, Step } from "../types.ts";

/** Steps in all, a block and each step inside it counted. */
export function countSteps(steps: Step[]): number {
  let n = 0;
  for (const s of steps) {
    n++;
    if ("block" in s) {
      n += countSteps(s.block.steps);
      for (const b of s.block.branches ?? []) n += countSteps(b.steps);
    }
  }
  return n;
}

/** `Sequence diagram · 4 participants · 12 steps`: what kind it is and how big. */
export function kindText(d: Diagram): string {
  switch (d.kind) {
    case "sequence":
      return `Sequence diagram · ${plural(d.participants.length, "participant")} · ${plural(countSteps(d.steps), "step")}`;
    case "component":
      return `Component diagram · ${plural(d.nodes.length, "part")} · ${plural(d.edges.length, "connection")}`;
    case "c4":
      return `C4 ${d.level} diagram · ${plural(d.elements.length, "element")} · ${plural(d.relations.length, "relation")}`;
    case "er":
      return `ER diagram · ${plural(d.entities.length, "entity", "entities")} · ${plural(d.relationships.length, "relationship")}`;
  }
}
