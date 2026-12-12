import { sourcesOf } from "../diagram/sources.ts";
import { localIso } from "../review/draft.ts";
import type { TarsDocument } from "./types.ts";

export const DOCUMENT_FILE_SCHEMA_VERSION = "1.0";

/** What the model writes: the user's words and the document. */
export interface DocumentDraft {
  subject: string;
  document: TarsDocument;
}

/** The saved file: `.tars/explain/<timestamp>-<slug>.json`. */
export interface DocumentFile {
  schemaVersion: string;
  tool: { name: "tars"; version: string };
  createdAt: string;
  subject: string;
  document: TarsDocument;
  /** Every file the document cites, each once, sorted. */
  sources: string[];
  warnings: string[];
}

/** The files the items and the flow's diagram cite, each once, sorted. */
export function documentSources(d: TarsDocument): string[] {
  const files = [...d.entryPoints, ...d.dependencies, ...d.gotchas].flatMap((i) =>
    i.source ? [i.source.file] : [],
  );
  files.push(...sourcesOf(d.flow.diagram).map((s) => s.source.file));
  return [...new Set(files)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Builds the saved file from the model's draft and what the script knows. */
export function buildDocumentFile(opts: {
  draft: DocumentDraft;
  warnings: string[];
  version: string;
  now: Date;
}): DocumentFile {
  const { draft } = opts;
  return {
    schemaVersion: DOCUMENT_FILE_SCHEMA_VERSION,
    tool: { name: "tars", version: opts.version },
    createdAt: localIso(opts.now),
    subject: draft.subject,
    document: draft.document,
    sources: documentSources(draft.document),
    warnings: opts.warnings,
  };
}
