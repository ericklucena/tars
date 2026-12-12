// Installs the extension for Junie CLI and builds its command line (testing.md § The runner).
import { createHash } from "node:crypto";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

/** The id Junie gives a local marketplace (extension-format.md § Manifests). */
export function marketplaceId(root: string): string {
  return `local-${basename(root)}-${createHash("sha1").update(root).digest("hex").slice(0, 10)}`;
}

/**
 * Writes the project-scope file that installs `tars` from the marketplace at `root`, and lists
 * `.junie/` in the repository's `.git/info/exclude`, so the review sees a clean working tree.
 */
export async function writeExtensionsFile(project: string, root: string): Promise<void> {
  await mkdir(join(project, ".junie"), { recursive: true });
  const value = {
    [marketplaceId(root)]: { extensions: ["tars"], source: { type: "local", path: root } },
  };
  await writeFile(
    join(project, ".junie", "extensions.json"),
    `${JSON.stringify(value, null, 4)}\n`,
  );
  await mkdir(join(project, ".git", "info"), { recursive: true });
  await appendFile(join(project, ".git", "info", "exclude"), ".junie/\n");
}

export function junieArgs(o: {
  project: string;
  model: string;
  effort?: string;
  task: string;
}): string[] {
  return [
    "--trust-project",
    "--skip-update-check",
    "--project",
    o.project,
    "--model",
    o.model,
    ...(o.effort === undefined ? [] : ["--effort", o.effort]),
    "--output-format",
    "text",
    o.task,
  ];
}
