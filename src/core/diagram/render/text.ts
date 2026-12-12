import type { C4Store, C4Type } from "../types.ts";

const CODES: Record<string, string> = {
  "#": "#35;",
  '"': "#quot;",
  ";": "#59;",
  "<": "#lt;",
  ">": "#gt;",
  "|": "#124;",
};

/**
 * Text for a place where Mermaid reads entity codes (sequence messages, flowchart labels). One
 * pass, so the `#` and `;` of a code are not escaped again.
 */
export function mermaidText(text: string): string {
  return text.replace(/[#";<>|]/g, (c) => CODES[c] ?? c);
}

const BASE: Record<C4Type, string> = {
  person: "Person",
  system: "System",
  container: "Container",
  component: "Component",
};

/**
 * The C4 function Mermaid has for an element, or undefined when it has none (a person is neither
 * a database nor a queue). `Person_Ext`, `SystemDb`, `ContainerQueue_Ext`, and so on.
 */
export function c4Function(
  type: C4Type,
  store: C4Store | undefined,
  external: boolean,
): string | undefined {
  if (type === "person" && store !== undefined) return undefined;
  const kind = store === "db" ? "Db" : store === "queue" ? "Queue" : "";
  return `${BASE[type]}${kind}${external ? "_Ext" : ""}`;
}
