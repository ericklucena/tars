// A stand-in for the Junie CLI in tests of the evaluation runner. Not part of any bundle.
// FAKE_JUNIE_RECORD: a file; each call appends one JSON line with its argv, cwd and XDG_CONFIG_HOME.
// FAKE_JUNIE_MODE: comma-separated modes, one per call (the last repeats):
//   save | none | two | sleep | exit3 (saves, then exits 3)
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
if (args[0] === "--version") {
  process.stdout.write("Junie 0.0.0-fake\nsecond line\n");
  process.exit(0);
}

const record = process.env.FAKE_JUNIE_RECORD as string;
let index = 0;
try {
  index = readFileSync(record, "utf8").split("\n").filter(Boolean).length;
} catch {}
const project = args[args.indexOf("--project") + 1] as string;
const extensions = join(project, ".junie", "extensions.json");
const call = {
  args,
  cwd: process.cwd(),
  xdg: process.env.XDG_CONFIG_HOME,
  trust: process.env.JUNIE_TRUST_PROJECT,
  extensions: existsSync(extensions) ? JSON.parse(readFileSync(extensions, "utf8")) : null,
  status: existsSync(join(project, ".git"))
    ? execFileSync("git", ["status", "--porcelain"], { cwd: project, encoding: "utf8" })
    : null,
};
appendFileSync(record, `${JSON.stringify(call)}\n`);

const modes = (process.env.FAKE_JUNIE_MODE ?? "save").split(",");
const mode = modes[Math.min(index, modes.length - 1)];
const task = args[args.length - 1] as string;
const level = /: (\w+) branch$/.exec(task)?.[1] ?? "quick";

function save(name: string): void {
  const vector = JSON.parse(
    readFileSync(
      fileURLToPath(new URL("../../core/review/vectors/quick-empty.json", import.meta.url)),
      "utf8",
    ),
  );
  const dir = join(project, ".tars", "reviews");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), JSON.stringify({ ...vector, level }));
}

process.stdout.write("fake junie output\n");
if (mode === "save" || mode === "exit3") save("2026-01-01T00-00-00-a.json");
if (mode === "two") {
  save("2026-01-01T00-00-00-a.json");
  save("2026-01-01T00-00-01-a.json");
}
if (mode === "sleep") setTimeout(() => {}, 60_000);
else process.exit(mode === "exit3" ? 3 : 0);
