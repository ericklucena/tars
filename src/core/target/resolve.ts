import { lstat, readFile } from "node:fs/promises";
import { join } from "node:path";
import { defaultBase } from "./base.ts";
import { EMPTY_TREE, git, gitTry } from "./git.ts";

export const TARGET_KINDS = ["worktree", "branch", "range"] as const;
export type TargetKind = (typeof TARGET_KINDS)[number];
export const FILE_STATUSES = [
  "added",
  "modified",
  "deleted",
  "renamed",
  "copied",
  "type-changed",
] as const;
export type FileStatus = (typeof FILE_STATUSES)[number];

export interface ChangedFile {
  path: string;
  oldPath?: string;
  status: FileStatus;
  additions: number;
  deletions: number;
  binary: boolean;
}

export interface Refs {
  base: string | null;
  head: string | null;
  /** What the diff starts from. */
  baseSha: string;
  /** The base tip, when it differs from `baseSha`. */
  startSha: string | null;
  /** Where the diff ends; null for the working tree. */
  headSha: string | null;
}

export interface Target {
  root: string;
  kind: TargetKind;
  label: string;
  branch: string | null;
  refs: Refs;
  commits: { sha: string; subject: string }[];
  files: ChangedFile[];
  stats: { files: number; additions: number; deletions: number };
  warnings: string[];
}

export class TargetError extends Error {}

export const MAX_COMMITS = 500;
/** Written by TARS on first output; not a change of the user's while it is untracked. */
const OWN_FILE = ".tars/.gitignore";

const STATUS: Record<string, FileStatus> = {
  A: "added",
  M: "modified",
  D: "deleted",
  R: "renamed",
  C: "copied",
  T: "type-changed",
};

export interface NameStatus {
  path: string;
  oldPath?: string;
  status: FileStatus;
}

/** Parses `git diff --name-status -z`. */
export function parseNameStatus(z: string): NameStatus[] {
  const parts = z.split("\0");
  const out: NameStatus[] = [];
  let i = 0;
  while (i < parts.length) {
    const code = parts[i++] as string;
    if (code === "") continue;
    const letter = code.charAt(0);
    if (letter === "R" || letter === "C") {
      const oldPath = parts[i++] as string;
      const path = parts[i++] as string;
      out.push({ path, oldPath, status: STATUS[letter] as FileStatus });
    } else {
      out.push({ path: parts[i++] as string, status: STATUS[letter] ?? "modified" });
    }
  }
  return out;
}

export interface Numstat {
  additions: number;
  deletions: number;
  binary: boolean;
}

/** Parses `git diff --numstat -z` into counts by (new) path. */
export function parseNumstat(z: string): Map<string, Numstat> {
  const parts = z.split("\0");
  const out = new Map<string, Numstat>();
  let i = 0;
  while (i < parts.length) {
    const entry = parts[i++] as string;
    const m = /^(\d+|-)\t(\d+|-)\t([\s\S]*)$/.exec(entry);
    if (!m) continue;
    let path = m[3] as string;
    if (path === "") {
      i++; // the old path of a rename or copy
      path = parts[i++] as string;
    }
    const binary = m[1] === "-";
    out.set(path, {
      additions: binary ? 0 : Number(m[1]),
      deletions: binary ? 0 : Number(m[2]),
      binary,
    });
  }
  return out;
}

const DIFF = ["diff", "--relative", "-M", "--no-ext-diff", "--no-color"];

async function diffFiles(root: string, revs: string[]): Promise<ChangedFile[]> {
  const [names, counts] = await Promise.all([
    git(root, [...DIFF, "--name-status", "-z", ...revs, "--"]),
    git(root, [...DIFF, "--numstat", "-z", ...revs, "--"]),
  ]);
  const numbers = parseNumstat(counts);
  return parseNameStatus(names).map((f) => {
    const n = numbers.get(f.path) ?? { additions: 0, deletions: 0, binary: false };
    const file: ChangedFile = { path: f.path, status: f.status, ...n };
    if (f.oldPath !== undefined) file.oldPath = f.oldPath;
    return file;
  });
}

async function untracked(root: string, paths: string[] = []): Promise<string[]> {
  const out = await git(root, ["ls-files", "--others", "--exclude-standard", "-z", "--", ...paths]);
  return out.split("\0").filter((f) => f !== "" && !f.endsWith("/") && f !== OWN_FILE);
}

async function untrackedFile(root: string, path: string): Promise<ChangedFile | undefined> {
  const full = join(root, path);
  const info = await lstat(full).catch(() => null);
  if (info === null) return undefined;
  const file: ChangedFile = { path, status: "added", additions: 0, deletions: 0, binary: false };
  if (info.isSymbolicLink()) return { ...file, additions: 1 };
  if (!info.isFile()) return undefined;
  const bytes = await readFile(full);
  if (bytes.subarray(0, 8192).includes(0)) return { ...file, binary: true };
  let lines = 0;
  for (const b of bytes) if (b === 10) lines++;
  if (bytes.length > 0 && bytes[bytes.length - 1] !== 10) lines++;
  return { ...file, additions: lines };
}

const byPath = (a: ChangedFile, b: ChangedFile): number =>
  a.path < b.path ? -1 : a.path > b.path ? 1 : 0;

function stats(files: ChangedFile[]): Target["stats"] {
  return {
    files: files.length,
    additions: files.reduce((n, f) => n + f.additions, 0),
    deletions: files.reduce((n, f) => n + f.deletions, 0),
  };
}

function checkRev(rev: string): void {
  if (rev === "" || rev.startsWith("-")) throw new TargetError(`invalid revision: ${rev}`);
}

async function commitSha(root: string, rev: string): Promise<string> {
  checkRev(rev);
  const out = await gitTry(root, ["rev-parse", "--verify", "--quiet", `${rev}^{commit}`]);
  if (out === undefined || out.trim() === "") throw new TargetError(`unknown revision: ${rev}`);
  return out.trim();
}

async function currentBranch(root: string): Promise<string | null> {
  const out = await gitTry(root, ["symbolic-ref", "--quiet", "--short", "HEAD"]);
  return out === undefined ? null : out.trim();
}

async function headSha(root: string): Promise<string | undefined> {
  const out = await gitTry(root, ["rev-parse", "--verify", "--quiet", "HEAD^{commit}"]);
  return out === undefined ? undefined : out.trim();
}

async function listCommits(
  root: string,
  spec: string,
): Promise<{ commits: Target["commits"]; warnings: string[] }> {
  const total = Number((await git(root, ["rev-list", "--count", spec])).trim());
  const skip = Math.max(0, total - MAX_COMMITS);
  const out = await git(root, ["log", "--reverse", `--skip=${skip}`, "--format=%H%x1f%s", spec]);
  const commits = out
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [sha, subject] = line.split("\x1f");
      return { sha: sha as string, subject: subject ?? "" };
    });
  const warnings =
    skip > 0 ? [`commit list cut: ${total} commits, the ${MAX_COMMITS} oldest are listed`] : [];
  return { commits, warnings };
}

async function worktreeFiles(root: string, head: string | undefined): Promise<ChangedFile[]> {
  const tracked = await diffFiles(root, [head ?? EMPTY_TREE]);
  const fresh = (
    await Promise.all((await untracked(root)).map((f) => untrackedFile(root, f)))
  ).filter((f): f is ChangedFile => f !== undefined);
  return [...tracked, ...fresh].sort(byPath);
}

async function resolveWorktree(root: string): Promise<Target> {
  const head = await headSha(root);
  const branch = await currentBranch(root);
  const files = await worktreeFiles(root, head);
  return {
    root,
    kind: "worktree",
    label: branch === null ? "worktree" : `worktree-${branch}`,
    branch,
    refs: { base: "HEAD", head: null, baseSha: head ?? EMPTY_TREE, startSha: null, headSha: null },
    commits: [],
    files,
    stats: stats(files),
    warnings: [],
  };
}

async function resolveBranch(root: string, baseOpt: string | undefined): Promise<Target> {
  const head = await headSha(root);
  if (head === undefined) throw new TargetError("no commits yet; use --worktree");
  const branch = await currentBranch(root);
  if (branch === null) throw new TargetError("HEAD is detached; use --range or --worktree");
  const base = baseOpt ?? (await defaultBase(root));
  if (base === undefined) throw new TargetError("no base branch found; pass --base <branch>");
  const startSha = await commitSha(root, base);
  const mergeBase = (await gitTry(root, ["merge-base", startSha, head]))?.trim();
  if (!mergeBase) throw new TargetError(`no common ancestor: ${base} and ${branch}`);
  const { commits, warnings } = await listCommits(root, `${mergeBase}..${head}`);
  if (base === branch || base.endsWith(`/${branch}`)) {
    warnings.unshift("the branch is its base: nothing to compare");
  }
  if ((await worktreeFiles(root, head)).length > 0) {
    warnings.unshift("working tree has uncommitted changes; they are not part of this target");
  }
  const files = await diffFiles(root, [mergeBase, head]);
  return {
    root,
    kind: "branch",
    label: branch,
    branch,
    refs: { base, head: branch, baseSha: mergeBase, startSha, headSha: head },
    commits,
    files,
    stats: stats(files),
    warnings,
  };
}

async function resolveRange(root: string, range: string): Promise<Target> {
  const three = range.indexOf("...");
  const two = range.indexOf("..");
  const split = three >= 0 ? three : two;
  const branch = await currentBranch(root);
  let refs: Refs;
  let spec: string;
  if (split < 0) {
    const sha = await commitSha(root, range);
    const parent = (await gitTry(root, ["rev-parse", "--verify", "--quiet", `${sha}^1`]))?.trim();
    refs = { base: null, head: range, baseSha: parent || EMPTY_TREE, startSha: null, headSha: sha };
    spec = `${sha}^!`;
  } else {
    const a = range.slice(0, split) || "HEAD";
    const b = range.slice(split + (three >= 0 ? 3 : 2)) || "HEAD";
    const aSha = await commitSha(root, a);
    const bSha = await commitSha(root, b);
    if (three >= 0) {
      const mergeBase = (await gitTry(root, ["merge-base", aSha, bSha]))?.trim();
      if (!mergeBase) throw new TargetError(`no common ancestor: ${a} and ${b}`);
      refs = { base: a, head: b, baseSha: mergeBase, startSha: aSha, headSha: bSha };
      spec = `${mergeBase}..${bSha}`;
    } else {
      refs = { base: a, head: b, baseSha: aSha, startSha: null, headSha: bSha };
      spec = `${aSha}..${bSha}`;
    }
  }
  const { commits, warnings } = await listCommits(root, spec);
  const files = await diffFiles(root, [refs.baseSha, refs.headSha as string]);
  return {
    root,
    kind: "range",
    label: range,
    branch,
    refs,
    commits,
    files,
    stats: stats(files),
    warnings,
  };
}

/**
 * Resolves what to look at. With no `kind`: the working tree when it has changes, else the
 * current branch against its base. Reads only; nothing is fetched.
 */
export async function resolveTarget(opts: {
  root: string;
  kind?: TargetKind;
  range?: string;
  base?: string;
}): Promise<Target> {
  const { root } = opts;
  if ((await gitTry(root, ["rev-parse", "--git-dir"])) === undefined) {
    throw new TargetError(`not a git repository: ${root}`);
  }
  if (opts.kind === "worktree") return resolveWorktree(root);
  if (opts.kind === "branch") return resolveBranch(root, opts.base);
  if (opts.kind === "range") return resolveRange(root, opts.range ?? "");
  const dirty = await resolveWorktree(root);
  return dirty.files.length > 0 ? dirty : resolveBranch(root, opts.base);
}

/** The unified diff of a target, limited to `paths` when given. Untracked files are new files. */
export async function targetDiff(target: Target, paths: string[] = []): Promise<string> {
  const { root, refs } = target;
  if (target.kind !== "worktree") {
    return git(root, [...DIFF, refs.baseSha, refs.headSha as string, "--", ...paths]);
  }
  let out = await git(root, [...DIFF, refs.baseSha, "--", ...paths]);
  for (const file of await untracked(root, paths)) {
    out += await git(
      root,
      ["diff", "--no-index", "--no-color", "--no-ext-diff", "--", "/dev/null", file],
      {
        okCodes: [1],
      },
    );
  }
  return out;
}
