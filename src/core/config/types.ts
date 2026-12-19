export interface TarsConfig {
  version: 1;
  voice: { humor: number };
  review: {
    defaultLevel: "quick" | "standard" | "deep";
    renderers: string[];
    open: "none" | "md" | "html";
    ignore: string[];
  };
  stacks: "auto" | string[];
  guidelines: { extra: string[] };
  vcs: { host: "gitlab"; url?: string };
  tracker: { type: "jira"; baseUrl?: string; keyPattern: string; acceptanceField?: string };
  mr: { titleFormat: string };
}

export type Origin = "default" | "personal" | "project";

export interface ConfigProblem {
  /** Path as shown to the user. */
  file: string;
  /** 1-based. */
  line: number;
  /** Dotted key, or "" for a problem with the whole file. */
  key: string;
  message: string;
}

export const DEFAULT_CONFIG: TarsConfig = {
  version: 1,
  voice: { humor: 30 },
  review: {
    defaultLevel: "standard",
    renderers: ["chat", "md"],
    open: "none",
    ignore: ["**/generated/**", "**/*.lock", "**/dist/**"],
  },
  stacks: "auto",
  guidelines: { extra: [] },
  vcs: { host: "gitlab" },
  tracker: { type: "jira", keyPattern: "[A-Z][A-Z0-9]+-\\d+" },
  mr: { titleFormat: "{key} {type}: {summary}" },
};
