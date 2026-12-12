import type { TarsConfig } from "./config/types.ts";
import type { Target } from "./target/resolve.ts";

export interface Ticket {
  key: string;
  url: string | null;
  from: "branch" | "commit";
  others: string[];
}

type Tracker = TarsConfig["tracker"];

/** The link to a ticket, by tracker type. A second tracker type adds an entry here. */
const LINKS: Record<Tracker["type"], (baseUrl: string, key: string) => string> = {
  jira: (baseUrl, key) => `${baseUrl}/browse/${encodeURIComponent(key)}`,
};

const ALNUM = /[A-Za-z0-9]/;

/**
 * Matches of `pattern` in `text` that no letter or digit touches. With `atSegmentStart` a match
 * must also start the text or follow a `/`. Empty matches are skipped.
 */
export function findKeys(text: string, pattern: string, atSegmentStart: boolean): string[] {
  const keys: string[] = [];
  for (const m of text.matchAll(new RegExp(pattern, "g"))) {
    const key = m[0];
    if (key === "") continue;
    const before = text[m.index - 1];
    const after = text[m.index + key.length];
    if (before !== undefined && ALNUM.test(before)) continue;
    if (after !== undefined && ALNUM.test(after)) continue;
    if (atSegmentStart && before !== undefined && before !== "/") continue;
    keys.push(key);
  }
  return keys;
}

/** The link to a ticket, or null without a base URL. */
export function ticketUrl(tracker: Tracker, key: string): string | null {
  if (tracker.baseUrl === undefined || tracker.baseUrl === "") return null;
  return LINKS[tracker.type](tracker.baseUrl.replace(/\/+$/, ""), key);
}

/**
 * The ticket of a target (T1, T2): the first key in the branch name, else in the commit subjects,
 * oldest first. A range has no branch of its own, so only its commits are read.
 */
export function ticketOf(
  target: Pick<Target, "kind" | "branch" | "commits">,
  tracker: Tracker,
): Ticket | null {
  const fromBranch =
    target.kind !== "range" && target.branch !== null
      ? findKeys(target.branch, tracker.keyPattern, true)
      : [];
  const fromCommits = target.commits.flatMap((c) => findKeys(c.subject, tracker.keyPattern, false));
  const all = [...new Set([...fromBranch, ...fromCommits])];
  const key = all[0];
  if (key === undefined) return null;
  return {
    key,
    url: ticketUrl(tracker, key),
    from: fromBranch.length > 0 ? "branch" : "commit",
    others: all.slice(1),
  };
}
