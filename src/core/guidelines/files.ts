import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";

export const MAX_BYTES = 256 * 1024;

/**
 * Markdown files in `dir`, sorted by path. Symlinks to files are listed (the caller checks where
 * they lead); symlinked folders are not entered. A missing folder lists nothing.
 */
export async function listMarkdown(dir: string, recursive: boolean): Promise<string[]> {
  const out: string[] = [];
  async function visit(current: string): Promise<void> {
    const entries = await readdir(current, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        if (recursive) await visit(path);
      } else if (entry.name.endsWith(".md")) {
        const isFile =
          entry.isFile() ||
          (entry.isSymbolicLink() && (await stat(path).catch(() => null))?.isFile());
        if (isFile) out.push(path);
      }
    }
  }
  await visit(dir);
  return out.sort();
}
