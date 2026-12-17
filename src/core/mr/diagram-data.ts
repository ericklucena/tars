import type { ComponentDiagram, ErDiagram, SequenceDiagram } from "../diagram/types.ts";

/** A valid sequence diagram of three parts; the second cites `src/app.ts`. */
export function sequence(over: Partial<SequenceDiagram> = {}): SequenceDiagram {
  return {
    kind: "sequence",
    title: "Login",
    participants: [
      { id: "ui", label: "Form" },
      { id: "app", label: "App", source: { file: "src/app.ts" } },
      { id: "db", label: "Store" },
    ],
    steps: [
      { message: { from: "ui", to: "app", text: "sign in", style: "call" } },
      { message: { from: "app", to: "db", text: "find", style: "call" } },
    ],
    ...over,
  };
}

/** A valid component diagram of two nodes. */
export function component(over: Partial<ComponentDiagram> = {}): ComponentDiagram {
  return {
    kind: "component",
    title: "Parts",
    nodes: [
      { id: "a", label: "A", shape: "component" },
      { id: "b", label: "B", shape: "store" },
    ],
    edges: [{ from: "a", to: "b", style: "solid" }],
    ...over,
  };
}

/** A valid ER diagram of two tables; `orders` cites `db/migrations/002_orders.sql`. */
export function er(over: Partial<ErDiagram> = {}): ErDiagram {
  return {
    kind: "er",
    title: "Orders",
    entities: [
      {
        id: "orders",
        label: "orders",
        attributes: [
          { type: "int", name: "id", keys: ["PK"] },
          { type: "int", name: "customer_id", keys: ["FK"] },
        ],
        source: { file: "db/migrations/002_orders.sql" },
      },
      {
        id: "customers",
        label: "customers",
        attributes: [{ type: "int", name: "id", keys: ["PK"] }],
      },
    ],
    relationships: [
      {
        from: "customers",
        to: "orders",
        fromCardinality: "exactly-one",
        toCardinality: "zero-or-more",
        identifying: false,
        label: "places",
      },
    ],
    ...over,
  };
}
