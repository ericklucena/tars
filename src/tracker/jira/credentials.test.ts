import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { credentialsPath, readCredentials } from "./credentials.ts";

const dir = (): string => realpathSync(mkdtempSync(join(tmpdir(), "tars-cred-")));

function file(content: string, mode = 0o600): string {
  const path = join(dir(), "jira-credentials.json");
  writeFileSync(path, content);
  chmodSync(path, mode);
  return path;
}

const CLOUD = "11111111-2222-3333-4444-555555555555";
const GOOD = JSON.stringify({ email: "me@example.invalid", token: "test-token", cloudId: CLOUD });
const state = async (path: string, platform?: NodeJS.Platform) => {
  const r = await readCredentials(path, platform);
  return r.ok ? "ok" : r.state;
};

test("a valid file gives the email and the token", async () => {
  assert.deepEqual(await readCredentials(file(GOOD)), {
    ok: true,
    credentials: { email: "me@example.invalid", token: "test-token", cloudId: CLOUD },
  });
});

test("a missing file and a folder in its place", async () => {
  assert.equal(await state(join(dir(), "nothing.json")), "no-credentials");
  const d = dir();
  mkdirSync(join(d, "x"));
  assert.equal(await state(join(d, "x")), "credentials-invalid");
});

test("a file others can read or write is unsafe, and only on Unix", async () => {
  for (const mode of [0o644, 0o640, 0o660, 0o606]) {
    assert.equal(await state(file(GOOD, mode), "linux"), "credentials-unsafe", mode.toString(8));
  }
  for (const mode of [0o600, 0o400]) {
    assert.equal(await state(file(GOOD, mode), "linux"), "ok", mode.toString(8));
  }
  assert.equal(await state(file(GOOD, 0o644), "win32"), "ok");
});

test("a file that is not what the setup writes is invalid", async () => {
  const bad = [
    "not json",
    "[]",
    "null",
    JSON.stringify({ email: "a@b.invalid", token: "t" }),
    JSON.stringify({ token: "t", cloudId: CLOUD }),
    JSON.stringify({ email: "a@b.invalid", cloudId: CLOUD }),
    JSON.stringify({ email: "", token: "t", cloudId: CLOUD }),
    JSON.stringify({ email: "a@b.invalid", token: "", cloudId: CLOUD }),
    JSON.stringify({ email: "a@b.invalid", token: 5, cloudId: CLOUD }),
    JSON.stringify({ email: "a@b.invalid", token: "t", cloudId: "" }),
    JSON.stringify({ email: "a@b.invalid", token: "t", cloudId: "abc" }),
    JSON.stringify({ email: "a@b.invalid", token: "t", cloudId: `${CLOUD}/../x` }),
    JSON.stringify({ email: "a@b.invalid", token: "t", cloudId: 5 }),
    JSON.stringify({ email: "a@b.invalid", token: "t", cloudId: CLOUD, extra: true }),
  ];
  for (const text of bad) assert.equal(await state(file(text)), "credentials-invalid", text);
});

test("a failure carries the state only, never the content", async () => {
  const r = await readCredentials(
    file(JSON.stringify({ email: "a@b.invalid", token: "secret-1", cloudId: CLOUD, x: 1 })),
  );
  assert.deepEqual(r, { ok: false, state: "credentials-invalid" });
});

test("the path follows XDG_CONFIG_HOME, ignoring an empty or relative one", () => {
  assert.equal(
    credentialsPath({ XDG_CONFIG_HOME: "/x/cfg" }, "/home/u"),
    "/x/cfg/tars/jira-credentials.json",
  );
  for (const xdg of [undefined, "", "relative/dir"]) {
    assert.equal(
      credentialsPath({ XDG_CONFIG_HOME: xdg }, "/home/u"),
      "/home/u/.config/tars/jira-credentials.json",
      String(xdg),
    );
  }
});
