// Builders for the MR evaluation tests: a case, and a saved description that passes every check.

import { buildMr } from "../../core/mr/draft.ts";
import { renderMrMarkdown } from "../../core/mr/render/markdown.ts";
import { draft, SHA_A, SHA_C, target } from "../../core/mr/test-data.ts";
import type { MrDescription } from "../../core/mr/types.ts";
import type { MrCase } from "./mr-case.ts";

/** A case whose `passingRun` is the draft of `test-data.ts`. */
export function mrCase(over: Partial<MrCase> = {}): MrCase {
  return {
    repo: "r",
    name: "c",
    description: "A case.",
    branch: "feature/ABC-123-login",
    commits: [
      { message: "ABC-123 add login", deleted: [] },
      { message: "Add login tests; npm test passes", deleted: [] },
    ],
    config: null,
    review: null,
    expect: {
      ticket: { key: "ABC-123", from: "branch", others: [] },
      types: ["feat"],
      tests: ["src/app.test.ts"],
      testCommits: [2],
      deployment: false,
      screenshots: false,
    },
    ...over,
  };
}

/** The saved description and its Markdown for `mrCase()`; `edit` changes the JSON before it renders. */
export function passingRun(edit: (mr: MrDescription) => void = () => {}): {
  json: MrDescription;
  md: string;
} {
  const mr = buildMr({
    draft: draft(),
    target: target({
      commits: [
        { sha: SHA_C, subject: "ABC-123 add login" },
        { sha: SHA_A, subject: "Add login tests; npm test passes" },
      ],
    }),
    ticket: { key: "ABC-123", url: null, from: "branch", others: [] },
    review: null,
    titleFormat: "{key} {type}: {summary}",
    ignore: [],
    version: "0.3.0",
    now: new Date(0),
  });
  edit(mr);
  return { json: mr, md: renderMrMarkdown(mr) };
}
