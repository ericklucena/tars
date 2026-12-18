// A stand-in for the Junie and Claude Code CLIs in tests of the evaluation runner. Not part of any bundle.
// FAKE_JUNIE_RECORD: a file; each call appends one JSON line with its argv, cwd and XDG_CONFIG_HOME.
// FAKE_JUNIE_MODE: comma-separated modes, one per call (the last repeats):
//   save | none | two | sleep | exit3 (saves, then exits 3)
//   answer (prints a TASK RESULT section naming the project folder)
//   gaps | gaps-two (a test-gap report and its Markdown, or two)
//   mr | mr-two | mr-nomd (an MR description, two, or the JSON only)
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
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
const at = args.indexOf("--project");
const project = at >= 0 ? (args[at + 1] as string) : process.cwd();
const extensions = join(project, ".junie", "extensions.json");
const call = {
  args,
  cwd: process.cwd(),
  xdg: process.env.XDG_CONFIG_HOME,
  trust: process.env.JUNIE_TRUST_PROJECT,
  extensions: existsSync(extensions) ? JSON.parse(readFileSync(extensions, "utf8")) : null,
  tickets: existsSync(join(project, ".tars", "tickets"))
    ? readdirSync(join(project, ".tars", "tickets"))
    : null,
  status: existsSync(join(project, ".git"))
    ? execFileSync("git", ["status", "--porcelain"], { cwd: project, encoding: "utf8" })
    : null,
};
appendFileSync(record, `${JSON.stringify(call)}\n`);

const modes = (process.env.FAKE_JUNIE_MODE ?? "save").split(",");
const mode = modes[Math.min(index, modes.length - 1)];
const task = args[args.length - 1] as string;
const level = /(\w+) branch$/.exec(task)?.[1] ?? "quick";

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

function saveMr(name: string, md: boolean): void {
  const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), "utf8");
  const dir = join(project, ".tars", "mr");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.json`), read("../../core/mr/vectors/full.json"));
  if (md) writeFileSync(join(dir, `${name}.md`), read("../../core/mr/render/expected/full.md"));
}

function saveGaps(name: string): void {
  const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), "utf8");
  const dir = join(project, ".tars", "test-gaps");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.json`), read("../../core/test-gaps/vectors/full.json"));
  writeFileSync(join(dir, `${name}.md`), read("../../core/test-gaps/render/expected/full.md"));
}

process.stdout.write("fake junie output\n");
if (mode === "gaps" || mode === "gaps-two") saveGaps("2026-01-01T00-00-00-a");
if (mode === "gaps-two") saveGaps("2026-01-01T00-00-01-a");
if (mode === "answer") {
  process.stdout.write(`\u001b[1mTASK RESULT\u001b[0m\nDone in ${project}/.tars/x.md\n`);
}
if (mode === "mr" || mode === "mr-two" || mode === "mr-nomd") {
  saveMr("2026-01-01T00-00-00-a", mode !== "mr-nomd");
}
if (mode === "mr-two") saveMr("2026-01-01T00-00-01-a", true);
if (mode === "save" || mode === "exit3") save("2026-01-01T00-00-00-a.json");
if (mode === "two") {
  save("2026-01-01T00-00-00-a.json");
  save("2026-01-01T00-00-01-a.json");
}
if (mode === "sleep") setTimeout(() => {}, 60_000);
else process.exit(mode === "exit3" ? 3 : 0);
