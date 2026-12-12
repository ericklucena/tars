import { realpath } from "node:fs/promises";
import { resolve, sep } from "node:path";

/**
 * Where a script may read and delete a draft: its real path, symbolic links resolved, must be
 * inside `<root>/.tars/drafts/`, so a saved result can delete it without asking and can never
 * delete `config.yml` or a file under `guidelines/`, which are committed. `error` is the
 * script's message, without its prefix.
 */
export async function draftFile(
  root: string,
  given: string,
): Promise<{ real: string } | { error: string }> {
  const real = await realpath(resolve(root, given)).catch(() => null);
  if (real === null) return { error: `draft not found: ${given}` };
  const drafts = await realpath(resolve(root, ".tars/drafts")).catch(() => null);
  if (drafts === null || !real.startsWith(drafts + sep)) {
    return { error: `the draft must be inside ${resolve(root, ".tars/drafts")}: ${given}` };
  }
  return { real };
}
