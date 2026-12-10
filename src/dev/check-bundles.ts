import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";

export const BUNDLE_DIR = "extensions/tars/scripts";

/** `git status --porcelain` output for the bundle folder: empty means nothing differs. */
export function bundleReport(porcelain: string): { ok: boolean; lines: string[] } {
  const lines = porcelain.split("\n").filter((line) => line.trim() !== "");
  return { ok: lines.length === 0, lines };
}

function main(): number {
  const porcelain = execFileSync(
    "git",
    ["status", "--porcelain", "--untracked-files=all", "--", BUNDLE_DIR],
    { encoding: "utf8" },
  );
  const report = bundleReport(porcelain);
  if (report.ok) {
    console.log("check-bundles: bundles match the commit");
    return 0;
  }
  for (const line of report.lines) console.log(line);
  console.log(
    "check-bundles: built bundles differ from the commit; run npm run build and commit them",
  );
  return 1;
}

if (process.argv[1] && import.meta.filename === realpathSync(process.argv[1])) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`check-bundles: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
