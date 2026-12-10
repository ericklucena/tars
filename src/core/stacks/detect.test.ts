import assert from "node:assert/strict";
import { mkdir, mkdtemp, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { detectStacks } from "./detect.ts";
import { loadProfiles } from "./profiles.ts";

const profiles = await loadProfiles("extensions/tars/profiles");
const detect = (root: string) => detectStacks(root, profiles);
const names = async (root: string) => (await detect(root)).map((s) => s.name);

async function repo(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "tars-det-"));
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), text);
  }
  return root;
}

const SPRING = "<parent><groupId>org.springframework.boot</groupId></parent>";
const REACT_VITE = '{"dependencies":{"react":"18"},"devDependencies":{"vite":"5"}}';

test("fixtures", async () => {
  const at = (n: string) => detect(`evals/repos/${n}`);
  assert.deepEqual(await at("java-spring"), [
    { name: "java", markers: ["pom.xml"] },
    { name: "java-spring", markers: ["pom.xml"] },
  ]);
  assert.deepEqual(await at("java-jersey"), [
    { name: "java", markers: ["pom.xml"] },
    { name: "java-jersey", markers: ["pom.xml"] },
  ]);
  assert.deepEqual(await at("react-vite"), [{ name: "react-vite", markers: ["package.json"] }]);
  assert.deepEqual(await at("mixed"), [
    { name: "java", markers: ["backend/pom.xml"] },
    { name: "java-spring", markers: ["backend/pom.xml"] },
    { name: "react-vite", markers: ["apps/web/package.json"] },
  ]);
  assert.deepEqual(await at("unknown"), []);
});

test("Spring Boot with Jersey matches both Java profiles", async () => {
  const root = await repo({
    "pom.xml": `${SPRING}<artifactId>spring-boot-starter-jersey</artifactId><groupId>org.glassfish.jersey.ext</groupId>`,
  });
  assert.deepEqual(await names(root), ["java", "java-jersey", "java-spring"]);
});

test("a Gradle Kotlin build file is a marker", async () => {
  const root = await repo({ "build.gradle.kts": 'plugins { id("org.springframework.boot") }' });
  assert.deepEqual(await detect(root), [
    { name: "java", markers: ["build.gradle.kts"] },
    { name: "java-spring", markers: ["build.gradle.kts"] },
  ]);
});

test("a Java build with no framework matches only the language profile", async () => {
  const root = await repo({ "build.gradle": "plugins { id 'java-library' }" });
  assert.deepEqual(await detect(root), [{ name: "java", markers: ["build.gradle"] }]);
});

test("the Vite React plugin alone is not React with Vite", async () => {
  const root = await repo({ "package.json": '{"devDependencies":{"@vitejs/plugin-react":"4"}}' });
  assert.deepEqual(await names(root), []);
});

test("React without Vite does not match", async () => {
  const root = await repo({ "package.json": '{"dependencies":{"react":"18"}}' });
  assert.deepEqual(await names(root), []);
});

test("skipped folders: skipDirs and hidden folders", async () => {
  const root = await repo({
    "node_modules/x/package.json": REACT_VITE,
    ".hidden/pom.xml": SPRING,
    "target/pom.xml": SPRING,
  });
  assert.deepEqual(await names(root), []);
});

test("depth: level 3 is searched, level 4 is not", async () => {
  const found = await repo({ "a/b/c/pom.xml": SPRING });
  assert.deepEqual(await detect(found), [
    { name: "java", markers: ["a/b/c/pom.xml"] },
    { name: "java-spring", markers: ["a/b/c/pom.xml"] },
  ]);
  const missed = await repo({ "a/b/c/d/pom.xml": SPRING });
  assert.deepEqual(await names(missed), []);
});

test("symlinked folders are not followed", async () => {
  const target = await repo({ "pom.xml": SPRING });
  const root = await repo({ "readme.txt": "x" });
  await symlink(target, join(root, "linked"));
  assert.deepEqual(await names(root), []);
});

test("a marker file over 1 MiB is skipped", async () => {
  const root = await repo({ "pom.xml": SPRING + " ".repeat(2 * 1024 * 1024) });
  assert.deepEqual(await names(root), []);
});

test("an empty root and a missing root", async () => {
  assert.deepEqual(await names(await repo({})), []);
  assert.deepEqual(await names("/nonexistent/tars-root"), []);
});

test("markers are listed once each, sorted", async () => {
  const root = await repo({ "b/pom.xml": SPRING, "a/pom.xml": SPRING });
  assert.deepEqual(await detect(root), [
    { name: "java", markers: ["a/pom.xml", "b/pom.xml"] },
    { name: "java-spring", markers: ["a/pom.xml", "b/pom.xml"] },
  ]);
});

test("a marker with no `contains` matches by name alone", async () => {
  const only = [{ name: "plain", description: "p", detect: [{ file: "Makefile" }] }];
  const root = await repo({ Makefile: "" });
  assert.deepEqual(await detectStacks(root, only), [{ name: "plain", markers: ["Makefile"] }]);
});
