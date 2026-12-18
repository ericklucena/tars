import assert from "node:assert/strict";
import { test } from "node:test";
import { type TicketState, ticketMessage, ticketReason } from "./reader.ts";

const STATES: TicketState[] = [
  "read",
  "no-key",
  "no-credentials",
  "credentials-unsafe",
  "credentials-invalid",
  "rejected",
  "not-found",
  "unreachable",
];

test("each state has the wording of the spec", () => {
  const say = (s: TicketState) =>
    ticketMessage(s, { key: "ABC-1", path: "/p/jira-credentials.json", reason: "HTTP 503" });
  assert.equal(say("read"), "Ticket ABC-1 read.");
  assert.equal(say("no-key"), "No ticket key found, so no ticket was read.");
  assert.equal(
    say("no-credentials"),
    "Tickets are not read: no Jira credentials. See the Jira setup in the README.",
  );
  assert.equal(
    say("credentials-unsafe"),
    "Tickets are not read: the credentials file is readable by other users. Run chmod 600 /p/jira-credentials.json.",
  );
  assert.equal(
    say("credentials-invalid"),
    "Tickets are not read: the credentials file is not valid. See the Jira setup in the README.",
  );
  assert.equal(
    say("rejected"),
    "Tickets are not read: Jira rejected the token. It may have expired or lack the read:jira-work scope. Create a new token and replace the credentials file (see the Jira setup in the README).",
  );
  assert.equal(
    say("not-found"),
    "Ticket ABC-1 was not found. It may not exist, you may not have access, or the cloudId in the credentials file may be wrong.",
  );
  assert.equal(say("unreachable"), "Tickets are not read: Jira could not be reached (HTTP 503).");
});

test("a message with no arguments has no placeholder left", () => {
  for (const s of STATES) assert.doesNotMatch(ticketMessage(s), /[<>]|undefined/, s);
});

test("a reason is the message without its lead, and a message without the lead is whole", () => {
  assert.equal(
    ticketReason("no-credentials"),
    "no Jira credentials. See the Jira setup in the README.",
  );
  assert.equal(
    ticketReason("credentials-unsafe", { path: "/p" }),
    "the credentials file is readable by other users. Run chmod 600 /p.",
  );
  assert.equal(
    ticketReason("credentials-invalid"),
    "the credentials file is not valid. See the Jira setup in the README.",
  );
  assert.equal(ticketReason("no-key"), ticketMessage("no-key"));
});
