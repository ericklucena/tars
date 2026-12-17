export const DIAGRAM_SCHEMA_VERSION = "1.1";

export const DIAGRAM_KINDS = ["sequence", "component", "c4", "er"] as const;
export type DiagramKind = (typeof DIAGRAM_KINDS)[number];

export const MESSAGE_STYLES = ["call", "reply", "async"] as const;
export type MessageStyle = (typeof MESSAGE_STYLES)[number];

export const BLOCK_TYPES = ["loop", "opt", "alt", "par", "critical", "break"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export const NODE_SHAPES = ["component", "store", "external"] as const;
export type NodeShape = (typeof NODE_SHAPES)[number];

export const EDGE_STYLES = ["solid", "dotted"] as const;
export type EdgeStyle = (typeof EDGE_STYLES)[number];

export const DIRECTIONS = ["LR", "TB"] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const C4_LEVELS = ["context", "container", "component"] as const;
export type C4Level = (typeof C4_LEVELS)[number];

export const C4_TYPES = ["person", "system", "container", "component"] as const;
export type C4Type = (typeof C4_TYPES)[number];

export const C4_STORES = ["db", "queue"] as const;
export type C4Store = (typeof C4_STORES)[number];

export const ER_KEYS = ["PK", "FK", "UK"] as const;
export type ErKey = (typeof ER_KEYS)[number];

export const CARDINALITIES = ["zero-or-one", "exactly-one", "zero-or-more", "one-or-more"] as const;
export type Cardinality = (typeof CARDINALITIES)[number];

/** Where in the project the item is; never written to the Mermaid text. */
export interface SourceRef {
  file: string;
  startLine?: number;
  endLine?: number;
}

interface Base {
  title: string;
  description?: string;
}

export interface Participant {
  id: string;
  label: string;
  actor?: boolean;
  source?: SourceRef;
}

export interface MessageStep {
  message: { from: string; to: string; text: string; style: MessageStyle };
}
export interface NoteStep {
  note: { over: string[]; text: string };
}
export interface Branch {
  label: string;
  steps: Step[];
}
export interface BlockStep {
  block: { type: BlockType; label: string; steps: Step[]; branches?: Branch[] };
}
export type Step = MessageStep | NoteStep | BlockStep;

export interface SequenceDiagram extends Base {
  kind: "sequence";
  participants: Participant[];
  steps: Step[];
}

export interface Group {
  id: string;
  label: string;
  source?: SourceRef;
}
export interface ComponentNode {
  id: string;
  label: string;
  shape: NodeShape;
  group?: string;
  source?: SourceRef;
}
export interface Edge {
  from: string;
  to: string;
  label?: string;
  style: EdgeStyle;
}
export interface ComponentDiagram extends Base {
  kind: "component";
  direction?: Direction;
  groups?: Group[];
  nodes: ComponentNode[];
  edges: Edge[];
}

export interface Boundary {
  id: string;
  label: string;
  source?: SourceRef;
}
export interface C4Element {
  id: string;
  type: C4Type;
  label: string;
  technology?: string;
  description?: string;
  store?: C4Store;
  external?: boolean;
  boundary?: string;
  source?: SourceRef;
}
export interface Relation {
  from: string;
  to: string;
  label: string;
  technology?: string;
}
export interface C4Diagram extends Base {
  kind: "c4";
  level: C4Level;
  boundaries?: Boundary[];
  elements: C4Element[];
  relations: Relation[];
}

export interface Attribute {
  type: string;
  name: string;
  keys?: ErKey[];
  comment?: string;
}
export interface Entity {
  id: string;
  label: string;
  attributes: Attribute[];
  source?: SourceRef;
}
export interface Relationship {
  from: string;
  to: string;
  fromCardinality: Cardinality;
  toCardinality: Cardinality;
  identifying: boolean;
  label: string;
}
export interface ErDiagram extends Base {
  kind: "er";
  entities: Entity[];
  relationships: Relationship[];
}

export type Diagram = SequenceDiagram | ComponentDiagram | C4Diagram | ErDiagram;
