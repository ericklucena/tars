import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readTicketRecord } from "./file.ts";

const record = {
  schemaVersion: "1.0",
  tool: { name: "tars", version: "0.2.0" },
  key: "ABC-1",
  url: null,
  fetchedAt: "2026-12-18T10:30:00Z",
  summary: "A title",
  issueType: "Story",
  status: "To Do",
  labels: [],
  description: "",
  truncated: false,
};

function file(content: string): string {
  const path = join(mkdtempSync(join(tmpdir(), "tars-ticket-")), "t.json");
  writeFileSync(path, content);
  return path;
}

test("a valid record is returned", async () => {
  assert.deepEqual(await readTicketRecord(file(JSON.stringify(record)), "t.json"), record);
});

test("a missing file, text that is not JSON and an invalid record are problems as text", async () => {
  const missing = await readTicketRecord(join(tmpdir(), "tars-none", "t.json"), "t.json");
  assert.match(String(missing), /^cannot read t\.json: /);
  assert.match(String(await readTicketRecord(file("{"), "t.json")), /^cannot read t\.json: /);
  const bad = await readTicketRecord(file(JSON.stringify({ ...record, key: "" })), "t.json");
  assert.match(String(bad), /^t\.json: /);
});
