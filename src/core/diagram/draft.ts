import { localIso } from "../review/draft.ts";
import { sourceFiles } from "./sources.ts";
import type { Diagram } from "./types.ts";

export const DIAGRAM_FILE_SCHEMA_VERSION = "1.0";

/** What the model writes: the user's words and the diagram. */
export interface DiagramDraft {
  subject: string;
  diagram: Diagram;
}

/** The saved file: `.tars/diagrams/<timestamp>-<slug>.json`. */
export interface DiagramFile {
  schemaVersion: string;
  tool: { name: "tars"; version: string };
  createdAt: string;
  subject: string;
  diagram: Diagram;
  /** Every file the diagram cites, each once, sorted. */
  sources: string[];
  warnings: string[];
}

/** Builds the saved file from the model's draft and what the script knows. */
export function buildDiagramFile(opts: {
  draft: DiagramDraft;
  warnings: string[];
  version: string;
  now: Date;
}): DiagramFile {
  const { draft } = opts;
  return {
    schemaVersion: DIAGRAM_FILE_SCHEMA_VERSION,
    tool: { name: "tars", version: opts.version },
    createdAt: localIso(opts.now),
    subject: draft.subject,
    diagram: draft.diagram,
    sources: sourceFiles(draft.diagram),
    warnings: opts.warnings,
  };
}
