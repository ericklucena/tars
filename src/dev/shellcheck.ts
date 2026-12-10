import { execFileSync, spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";

export function parseFileList(zOutput: string): string[] {
  return zOutput.split("\0").filter(Boolean).sort();
}

export interface MissingShellcheck {
  message: string;
  code: 0 | 2;
  stream: "stdout" | "stderr";
}

/** In CI a missing ShellCheck is an error; locally it is skipped with a notice. */
export function missingShellcheck(ci: boolean): MissingShellcheck {
  return ci
    ? { message: "shellcheck: not installed", code: 2, stream: "stderr" }
    : { message: "shellcheck: not installed, skipped (CI runs it)", code: 0, stream: "stdout" };
}

function main(): number {
  const listed = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "*.sh"],
    { encoding: "utf8" },
  );
  const files = parseFileList(listed);
  if (files.length === 0) {
    console.log("shellcheck: no shell scripts");
    return 0;
  }
  const result = spawnSync("shellcheck", files, { stdio: "inherit" });
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") {
    const missing = missingShellcheck(Boolean(process.env.CI));
    (missing.stream === "stderr" ? console.error : console.log)(missing.message);
    return missing.code;
  }
  if (result.error) throw result.error;
  return result.status ?? 2;
}

if (process.argv[1] && import.meta.filename === realpathSync(process.argv[1])) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`shellcheck: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
