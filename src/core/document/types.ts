import type { Diagram, SourceRef } from "../diagram/types.ts";

export const DOCUMENT_SCHEMA_VERSION = "1.0";

export const DOCUMENT_KINDS = ["explanation"] as const;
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

export type TarsDocument = Explanation;
