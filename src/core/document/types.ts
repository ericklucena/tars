import type { Diagram, SourceRef } from "../diagram/types.ts";

export const DOCUMENT_SCHEMA_VERSION = "1.2";

export const DOCUMENT_KINDS = ["explanation", "onboarding", "brainstorm"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** A named thing with one line about it; `source` is where it is in the code. */
export interface DocItem {
  name: string;
  text: string;
  source?: SourceRef;
}

/** E1: purpose, entry points, flow, dependencies, gotchas. */
export interface Explanation {
  kind: "explanation";
  title: string;
  purpose: string;
  entryPoints: DocItem[];
  flow: { text: string; diagram: Diagram };
  dependencies: DocItem[];
  gotchas: DocItem[];
}

/** A command the project writes down, with the file that defines or documents it. */
export interface DocCommand {
  command: string;
  text: string;
  source: SourceRef;
}

/** O1: what it does, how to run, how to test, architecture, conventions, where to start. */
export interface Onboarding {
  kind: "onboarding";
  title: string;
  whatItDoes: string;
  howToRun: { text?: string; requirements: DocItem[]; commands: DocCommand[] };
  howToTest: { text?: string; commands: DocCommand[] };
  architecture: { text: string; diagram: Diagram };
  conventions: DocItem[];
  whereToStart: DocItem[];
}

/** B1: the summary of a brainstorming interview. */
export interface Brainstorm {
  kind: "brainstorm";
  title: string;
  goal: string;
  decisions: DocItem[];
  rejected: DocItem[];
  openQuestions: DocItem[];
  risks: DocItem[];
  nextSteps: DocItem[];
}

export type TarsDocument = Explanation | Onboarding | Brainstorm;

/** The key that holds each kind's diagram: `flow.diagram` or `architecture.diagram`; none for a brainstorm. */
export const DIAGRAM_KEY: Record<DocumentKind, "flow" | "architecture" | undefined> = {
  explanation: "flow",
  onboarding: "architecture",
  brainstorm: undefined,
};

/** The diagram a document embeds, if its kind has one. */
export function documentDiagram(d: TarsDocument): Diagram | undefined {
  if (d.kind === "explanation") return d.flow.diagram;
  return d.kind === "onboarding" ? d.architecture.diagram : undefined;
}
