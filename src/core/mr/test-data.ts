import type { Target } from "../target/resolve.ts";
import type { MrDraft } from "./draft.ts";

export const SHA_A = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
export const SHA_B = "a1b2c3e4e5f60718293a4b5c6d7e8f9012345678";
export const SHA_C = "ffffffffffffffffffffffffffffffffffffffff";

const file = (path: string, status: "added" | "modified" | "deleted" | "renamed", extra = {}) => ({
  path,
  status,
  additions: 1,
  deletions: 0,
  binary: false,
  ...extra,
});

/** A branch target with a test file, a deleted file, a rename and three commits. */
export function target(over: Partial<Target> = {}): Target {
  return {
    root: "/work/app",
    kind: "branch",
    label: "feature/ABC-123-login",
    branch: "feature/ABC-123-login",
    refs: {
      base: "origin/main",
      head: "feature/ABC-123-login",
      baseSha: "1".repeat(40),
      startSha: "2".repeat(40),
      headSha: "3".repeat(40),
    },
    commits: [
      { sha: SHA_A, subject: "ABC-123 add login tests" },
      { sha: SHA_B, subject: "ABC-123 tidy" },
      { sha: SHA_C, subject: "ABC-123 add login" },
    ],
    files: [
      file("src/app.test.ts", "added"),
      file("src/app.ts", "modified"),
      file("src/gone.ts", "deleted"),
      file("src/renamed.ts", "renamed", { oldPath: "src/prev.ts" }),
    ],
    stats: { files: 4, additions: 4, deletions: 0 },
    warnings: ["something to know"],
    ...over,
  } as Target;
}

/** A draft that passes every check against `target()`. */
export function draft(over: Partial<MrDraft> = {}): MrDraft {
  return {
    title: { type: "feat", summary: "Add login form" },
    summary: "Users could not sign in from the web client.",
    approach: "The form posts to a new endpoint that looks the user up and starts a session.",
    changes: [{ area: "Login", items: ["`app.ts` starts a session for a valid password."] }],
    reviewerGuide: {
      start: [{ file: "src/app.ts", note: "the login flow" }],
      focus: ["An unknown user and a wrong password give the same reply."],
    },
    testing: {
      evidence: [
        { kind: "test-file", file: "src/app.test.ts", note: "valid and invalid logins" },
        { kind: "commit", sha: SHA_A.slice(0, 7), note: "added the tests above" },
      ],
    },
    risk: { level: "medium", reason: "It is the sign-in path.", rollback: "Revert the merge." },
    ...over,
  };
}
