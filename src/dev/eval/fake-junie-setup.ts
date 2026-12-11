// Test helper: writes an executable Node file that runs fake-junie.ts, and the env it needs.
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export function fakeJunie(mode: string): {
  dir: string;
  command: string;
  record: string;
  env: NodeJS.ProcessEnv;
} {
  const dir = mkdtempSync(join(tmpdir(), "tars-fake-"));
  const command = join(dir, "junie");
  writeFileSync(
    command,
    `#!/usr/bin/env node\nawait import(${JSON.stringify(resolve("src/dev/eval/fake-junie.ts"))});\n`,
  );
  chmodSync(command, 0o755);
  const record = join(dir, "record.jsonl");
  return {
    dir,
    command,
    record,
    env: { ...process.env, FAKE_JUNIE_RECORD: record, FAKE_JUNIE_MODE: mode },
  };
}
