import { unlink } from "node:fs/promises";
import { join } from "node:path";
import { AREAS, type Area } from "./types.ts";

/** The five `deep` specialists: every baseline area except `general`. */
export const SPECIALIST_AREAS = AREAS.filter((a): a is Exclude<Area, "general"> => a !== "general");

/** The file a specialist writes its findings to, inside `.tars/drafts/`. */
export function specialistFile(area: Exclude<Area, "general">): string {
  return `review-${area}.json`;
}

/**
 * Deletes the specialists' files in `draftsDir`, only those five exact names. A file that is
 * missing is fine; the paths that could not be deleted are returned.
 */
export async function removeSpecialistFiles(draftsDir: string): Promise<string[]> {
  const left: string[] = [];
  for (const area of SPECIALIST_AREAS) {
    const path = join(draftsDir, specialistFile(area));
    try {
      await unlink(path);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") left.push(path);
    }
  }
  return left;
}
