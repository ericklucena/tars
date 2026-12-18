import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readAndSave } from "./read.ts";
import type { TicketOutcome } from "./reader.ts";
import type { TicketRecord } from "./types.ts";
import { validateTicketRecord } from "./validate.ts";

const record = JSON.parse(
  readFileSync("src/core/tickets/vectors/full.json", "utf8"),
) as TicketRecord;
const temp = (): string => realpathSync(mkdtempSync(join(tmpdir(), "tars-read-")));
const reader = (outcome: TicketOutcome) => ({ read: async () => outcome });

test("a read ticket is saved, valid, before it is returned", async () => {
  const root = temp();
  const line = await readAndSave({
    root,
    key: "ABC-123",
    reader: reader({ state: "read", record }),
    now: new Date(2026, 11, 18, 10, 30, 5),
  });
  assert.equal(line.state, "read");
  assert.equal(line.message, "Ticket ABC-123 read.");
  assert.deepEqual(line.record, record);
  const files = readdirSync(join(root, ".tars/tickets"));
  assert.deepEqual(files, ["2026-12-18T10-30-05-abc-123.json"]);
  const saved = JSON.parse(readFileSync(join(root, ".tars/tickets", files[0] as string), "utf8"));
  assert.deepEqual(saved, record);
  assert.equal(line.file, ".tars/tickets/2026-12-18T10-30-05-abc-123.json");
  assert.deepEqual(validateTicketRecord(saved), []);
  assert.ok(existsSync(join(root, ".tars/.gitignore")));
});

test("a state with no record writes nothing", async () => {
  const root = temp();
  const line = await readAndSave({
    root,
    key: "ABC-123",
    reader: reader({ state: "unreachable", reason: "HTTP 503" }),
  });
  assert.deepEqual(line, {
    state: "unreachable",
    message: "Tickets are not read: Jira could not be reached (HTTP 503).",
  });
  assert.equal("file" in line, false);
  assert.equal(existsSync(join(root, ".tars")), false);
});

test("two reads of one key do not overwrite each other", async () => {
  const root = temp();
  const now = new Date(2026, 11, 18, 10, 30, 5);
  const files: (string | undefined)[] = [];
  for (let i = 0; i < 2; i++) {
    const line = await readAndSave({
      root,
      key: "ABC-123",
      reader: reader({ state: "read", record }),
      now,
    });
    files.push(line.file);
  }
  assert.equal(readdirSync(join(root, ".tars/tickets")).length, 2);
  assert.deepEqual(files, [
    ".tars/tickets/2026-12-18T10-30-05-abc-123.json",
    ".tars/tickets/2026-12-18T10-30-05-abc-123-2.json",
  ]);
  for (const f of files) assert.ok(existsSync(join(root, f as string)));
});
