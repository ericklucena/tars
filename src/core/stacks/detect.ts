import type { Dirent } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import type { Profile } from "./profiles.ts";

export interface DetectedStack {
  name: string;
  /** Files that matched, relative to the root, `/`-separated, sorted. */
  markers: string[];
}

/** Folder levels below the root that are searched. */
export const MAX_DEPTH = 3;
const MAX_FILE_BYTES = 1024 * 1024;

export async function detectStacks(root: string, profiles: Profile[]): Promise<DetectedStack[]> {
  const skip = new Set(profiles.flatMap((p) => p.skipDirs ?? []));
  const markers = profiles.flatMap((profile) =>
    profile.detect.map((m) => ({
      profile: profile.name,
      file: m.file,
      contains: (m.contains ?? []).map((source) => new RegExp(source, "m")),
    })),
  );
  const fileNames = new Set(markers.map((m) => m.file));
  const found = new Map<string, Set<string>>();

  async function visit(dir: string, rel: string, depth: number): Promise<void> {
    let entries: Dirent[];
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const entry of entries) {
      const path = join(dir, entry.name);
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (depth < MAX_DEPTH && !entry.name.startsWith(".") && !skip.has(entry.name)) {
          await visit(path, relPath, depth + 1);
        }
      } else if (entry.isFile() && fileNames.has(entry.name)) {
        const candidates = markers.filter((m) => m.file === entry.name);
        const info = await stat(path).catch(() => null);
        if (!info || info.size > MAX_FILE_BYTES) continue;
        const text = candidates.some((m) => m.contains.length > 0)
          ? await readFile(path, "utf8").catch(() => null)
          : "";
        if (text === null) continue;
        for (const m of candidates) {
          if (m.contains.every((re) => re.test(text))) {
            const set = found.get(m.profile) ?? new Set<string>();
            set.add(relPath);
            found.set(m.profile, set);
          }
        }
      }
    }
  }

  await visit(root, "", 0);
  return [...found.entries()]
    .map(([name, files]) => ({ name, markers: [...files].sort() }))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}
