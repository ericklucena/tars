import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { draftFile, ticketFile } from "./draft-file.ts";

function project(): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "tars-file-")));
  for (const dir of ["drafts", "tickets", "config"])
    mkdirSync(join(root, ".tars", dir), { recursive: true });
  writeFileSync(join(root, ".tars/drafts/review.json"), "{}");
  writeFileSync(join(root, ".tars/tickets/2026-12-18T10-30-05-abc-123.json"), "{}");
  writeFileSync(join(root, ".tars/config.yml"), "");
  return root;
}

test("a draft is inside .tars/drafts, a ticket record inside .tars/tickets", async () => {
  const root = project();
  assert.deepEqual(await draftFile(root, ".tars/drafts/review.json"), {
    real: join(root, ".tars/drafts/review.json"),
  });
  const record = ".tars/tickets/2026-12-18T10-30-05-abc-123.json";
  assert.deepEqual(await ticketFile(root, record), { real: join(root, record) });
  assert.deepEqual(await ticketFile(root, join(root, record)), { real: join(root, record) });
});

test("each refuses the other's folder, other files and paths outside", async () => {
  const root = project();
  const tickets = join(root, ".tars/tickets");
  assert.deepEqual(await ticketFile(root, ".tars/drafts/review.json"), {
    error: `the ticket record must be inside ${tickets}: .tars/drafts/review.json`,
  });
  assert.deepEqual(await draftFile(root, ".tars/tickets/2026-12-18T10-30-05-abc-123.json"), {
    error: `the draft must be inside ${join(root, ".tars/drafts")}: .tars/tickets/2026-12-18T10-30-05-abc-123.json`,
  });
  const outside = join(root, "..", `${root.split("/").pop()}-outside.json`);
  writeFileSync(outside, "{}");
  for (const given of [".tars/config.yml", outside, `../${root.split("/").pop()}-outside.json`]) {
    const r = await ticketFile(root, given);
    assert.ok("error" in r && r.error.startsWith("the ticket record must be inside"), given);
  }
});

test("a missing file is not found, in its own words", async () => {
  const root = project();
  assert.deepEqual(await ticketFile(root, ".tars/tickets/none.json"), {
    error: "ticket record not found: .tars/tickets/none.json",
  });
  assert.deepEqual(await draftFile(root, ".tars/drafts/none.json"), {
    error: "draft not found: .tars/drafts/none.json",
  });
});

test("a symbolic link out of the folder is refused", async () => {
  const root = project();
  symlinkSync(join(root, ".tars/config.yml"), join(root, ".tars/tickets/link.json"));
  const r = await ticketFile(root, ".tars/tickets/link.json");
  assert.ok("error" in r && r.error.startsWith("the ticket record must be inside"));
});

test("with no tickets folder, a record is refused", async () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "tars-file-")));
  writeFileSync(join(root, "a.json"), "{}");
  const r = await ticketFile(root, "a.json");
  assert.ok("error" in r && r.error.startsWith("the ticket record must be inside"));
});
