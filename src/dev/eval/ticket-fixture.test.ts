import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { validateTicketRecord } from "../../core/tickets/validate.ts";
import { PLACED_AT, placeTicket, ticketSentence } from "./ticket-fixture.ts";

const RECORD = JSON.parse(readFileSync("src/core/tickets/vectors/full.json", "utf8")) as Parameters<
  typeof placeTicket
>[1];

test("the record is placed under .tars/tickets/ with the fixed name, valid, and not in git", async () => {
  const dir = mkdtempSync(join(tmpdir(), "tars-fixture-"));
  execFileSync("git", ["init", "-q"], { cwd: dir });
  const rel = await placeTicket(dir, RECORD);
  assert.equal(rel, `.tars/tickets/${PLACED_AT}-${RECORD.key}.json`);
  const saved: unknown = JSON.parse(readFileSync(join(dir, rel), "utf8"));
  assert.deepEqual(validateTicketRecord(saved), []);
  assert.deepEqual(saved, RECORD);
  assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: dir, encoding: "utf8" }), "");
  assert.equal(await placeTicket(dir, RECORD), rel, "placing it again is harmless");
});

test("the sentence names the file and says not to run the ticket script", () => {
  assert.equal(
    ticketSentence(".tars/tickets/x.json"),
    "The ticket is already read: its record is .tars/tickets/x.json. Use it and do not run the ticket script.",
  );
});
