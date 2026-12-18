import { realpath } from "node:fs/promises";
import { resolve, sep } from "node:path";

type Found = { real: string } | { error: string };

/**
 * A file the script may read, by its real path, symbolic links resolved, which must be inside
 * `<root>/.tars/<folder>/`. `what` names it in the errors. `error` is the script's message,
 * without its prefix.
 */
async function insideTars(
  root: string,
  given: string,
  folder: string,
  what: string,
  label: string,
): Promise<Found> {
  const real = await realpath(resolve(root, given)).catch(() => null);
  if (real === null) return { error: `${label} not found: ${given}` };
  const dir = await realpath(resolve(root, ".tars", folder)).catch(() => null);
  if (dir === null || !real.startsWith(dir + sep)) {
    return { error: `the ${what} must be inside ${resolve(root, ".tars", folder)}: ${given}` };
  }
  return { real };
}

/**
 * Where a script may read and delete a draft: its real path, symbolic links resolved, must be
 * inside `<root>/.tars/drafts/`, so a saved result can delete it without asking and can never
 * delete `config.yml` or a file under `guidelines/`, which are committed.
 */
export function draftFile(root: string, given: string): Promise<Found> {
  return insideTars(root, given, "drafts", "draft", "draft");
}

/** Where a script may read a saved ticket record: inside `<root>/.tars/tickets/`. */
export function ticketFile(root: string, given: string): Promise<Found> {
  return insideTars(root, given, "tickets", "ticket record", "ticket record");
}
