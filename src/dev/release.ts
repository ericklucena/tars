// npm run release <patch|minor|major|x.y.z>
// Bumps the version in package.json, package-lock.json and the plugin manifest, rebuilds the
// bundles (they carry the version), runs the checks, then commits `chore(release): vX.Y.Z` and
// tags it `vX.Y.Z`. It never pushes.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { nextVersion, setVersion } from "./release-version.ts";

const PLUGIN = "extensions/tars/.claude-plugin/plugin.json";

function fail(message: string): never {
  process.stderr.write(`release: ${message}\n`);
  process.exit(1);
}

const bump = process.argv[2];
if (bump === undefined) fail("usage: npm run release <patch|minor|major|x.y.z>");

if (execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim() !== "") {
  fail("the working tree has changes; commit or stash them first");
}

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
const next = nextVersion(pkg.version, bump);
if ("error" in next) fail(next.error);
const { version } = next;
const tag = `v${version}`;
if (execFileSync("git", ["tag", "--list", tag], { encoding: "utf8" }).trim() !== "") {
  fail(`the tag ${tag} already exists`);
}

// package-lock.json holds the version twice: at the top and under packages[""].
const lock = readFileSync("package-lock.json", "utf8");
const lockTop = setVersion(lock, version);
const lockRoot = lockTop === undefined ? undefined : setVersionAfter(lockTop, '"": {', version);

function setVersionAfter(text: string, marker: string, v: string): string | undefined {
  const at = text.indexOf(marker);
  if (at < 0) return undefined;
  const tail = setVersion(text.slice(at), v);
  return tail === undefined ? undefined : text.slice(0, at) + tail;
}

const files: [string, string | undefined][] = [
  ["package.json", setVersion(readFileSync("package.json", "utf8"), version)],
  ["package-lock.json", lockRoot],
  [PLUGIN, setVersion(readFileSync(PLUGIN, "utf8"), version)],
];
for (const [file, text] of files) if (text === undefined) fail(`no "version" key in ${file}`);
for (const [file, text] of files) writeFileSync(file, text as string);

execFileSync("npm", ["run", "build"], { stdio: "inherit" });
execFileSync("npm", ["run", "check"], { stdio: "inherit" });

execFileSync("git", ["add", "-A"], { stdio: "inherit" });
execFileSync("git", ["commit", "-q", "-m", `chore(release): ${tag}`], { stdio: "inherit" });
execFileSync("git", ["tag", "-a", tag, "-m", tag], { stdio: "inherit" });

process.stdout.write(
  `\nrelease: ${pkg.version} -> ${version}, committed and tagged ${tag}. Nothing is pushed:\n` +
    `  git push && git push origin ${tag}\n`,
);
