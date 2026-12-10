export type Layer = "project" | "stack" | "baseline";

export type SourceKind =
  | "tars"
  | "extra"
  | "junie"
  | "agents"
  | "claude"
  | "import"
  | "contributing"
  | "readme";

export interface Source {
  layer: Layer;
  /** Project-relative path for project files, `tars:profiles/<folder>/<file>` for bundled ones. */
  id: string;
  /** Absolute path. */
  path: string;
  bytes: number;
  kind?: SourceKind;
  profile?: string;
  /** Path globs from a `.claude/rules` file's front matter. */
  paths?: string[];
}

export interface Resolved {
  layers: { layer: Layer; sources: Source[] }[];
  warnings: string[];
}
