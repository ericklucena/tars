import { lstat, mkdir, open, unlink } from "node:fs/promises";
import { join } from "node:path";
import { slugify, timestamp } from "./slug.ts";

/** Output folders under `.tars/`. Later slices add theirs. */
export const OUTPUT_TYPES = [
  "reviews",
  "mr",
  "test-gaps",
  "diagrams",
  "explain",
  "onboarding",
  "brainstorm",
] as const;
export type OutputType = (typeof OUTPUT_TYPES)[number];

export class OutputError extends Error {}

export const GITIGNORE = `# Written by TARS. Generated output stays local; config.yml and guidelines/ are committed.
/*
!/.gitignore
!/config.yml
!/guidelines/
`;

export interface OutputFile {
  ext: string;
  content: string | Uint8Array;
}

export interface Written {
  /** Project-relative path without extension, `/`-separated. */
  base: string;
  /** Absolute paths, in the order given. */
  files: string[];
  gitignoreCreated: boolean;
}

const MAX_ATTEMPTS = 1000;
const EXT = /^[a-z0-9]+$/;

const code = (e: unknown): string | undefined => (e as NodeJS.ErrnoException).code;
const reason = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Creates `path` when missing; refuses a symbolic link or anything that is not a folder. */
async function ensureDir(path: string, shown: string): Promise<void> {
  const info = await lstat(path).catch((e) => {
    if (code(e) === "ENOENT") return null;
    throw new OutputError(`cannot write ${shown}: ${reason(e)}`);
  });
  if (info === null) {
    try {
      await mkdir(path);
    } catch (e) {
      // Another write created it in the meantime: check what is there now.
      if (code(e) === "EEXIST") return ensureDir(path, shown);
      throw new OutputError(`cannot write ${shown}: ${reason(e)}`);
    }
  } else if (info.isSymbolicLink()) {
    throw new OutputError(`${shown} is a symbolic link`);
  } else if (!info.isDirectory()) {
    throw new OutputError(`${shown} exists and is not a folder`);
  }
}

/** Creates `file` only if it does not exist; false when it does. */
async function create(file: string, content: string | Uint8Array): Promise<boolean> {
  let handle: Awaited<ReturnType<typeof open>>;
  try {
    handle = await open(file, "wx");
  } catch (e) {
    if (code(e) === "EEXIST") return false;
    throw e;
  }
  try {
    await handle.writeFile(content);
  } finally {
    await handle.close();
  }
  return true;
}

/**
 * Makes sure `<root>/.tars/` is a folder and holds `.gitignore`, creating what is missing and
 * never changing an existing `.gitignore`. `gitignoreCreated` is true only for the call that
 * created it. Refuses a symbolic link or a file in place of the folder.
 */
export async function ensureTars(root: string): Promise<{ gitignoreCreated: boolean }> {
  const tars = join(root, ".tars");
  await ensureDir(tars, ".tars");
  try {
    return { gitignoreCreated: await create(join(tars, ".gitignore"), GITIGNORE) };
  } catch (e) {
    throw new OutputError(`cannot write .tars/.gitignore: ${reason(e)}`);
  }
}

/**
 * Writes one or more files that share a base name to `.tars/<type>/<timestamp>-<slug>.<ext>`.
 * Never overwrites: on a name clash the whole set moves to `-2`, `-3`, and so on. Creates
 * `.tars/.gitignore` when missing and never changes it afterwards.
 */
export async function writeOutput(opts: {
  root: string;
  type: OutputType;
  label: string;
  files: OutputFile[];
  now?: Date;
}): Promise<Written> {
  const { root, type, files } = opts;
  if (!(OUTPUT_TYPES as readonly string[]).includes(type)) {
    throw new OutputError(`unknown output type: ${type}`);
  }
  if (files.length === 0) throw new OutputError("no files to write");
  const seen = new Set<string>();
  for (const { ext } of files) {
    if (!EXT.test(ext)) throw new OutputError(`invalid extension: ${ext}`);
    if (seen.has(ext)) throw new OutputError(`repeated extension: ${ext}`);
    seen.add(ext);
  }

  const { gitignoreCreated } = await ensureTars(root);
  const dir = join(root, ".tars", type);
  await ensureDir(dir, `.tars/${type}`);

  const stem = `${timestamp(opts.now ?? new Date())}-${slugify(opts.label)}`;
  for (let n = 1; n <= MAX_ATTEMPTS; n++) {
    const name = n === 1 ? stem : `${stem}-${n}`;
    const written: string[] = [];
    let clash = false;
    for (const { ext, content } of files) {
      const path = join(dir, `${name}.${ext}`);
      let created: boolean;
      try {
        created = await create(path, content);
      } catch (e) {
        const done = written.length > 0 ? ` (already written: ${written.join(", ")})` : "";
        throw new OutputError(`cannot write .tars/${type}/${name}.${ext}: ${reason(e)}${done}`);
      }
      if (!created) {
        clash = true;
        break;
      }
      written.push(path);
    }
    if (!clash) return { base: `.tars/${type}/${name}`, files: written, gitignoreCreated };
    await Promise.all(written.map((path) => unlink(path).catch(() => undefined)));
  }
  throw new OutputError(`cannot find a free name for .tars/${type}/${stem}`);
}
