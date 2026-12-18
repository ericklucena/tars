import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadMrCase } from "./mr-case.ts";

const VALID = {
  description: "A case.",
  branch: "feature/ABC-1-x",
  commits: [{ message: "ABC-1 do it" }, { message: "Delete it", deleted: ["a.txt"] }],
  expect: { ticket: null, types: ["feat"], tests: [] },
};

async function make(
  json: unknown,
  opts: { commit1?: boolean; review?: unknown } = {},
): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "tars-mrcase-"));
  const dir = join(root, "r", "c");
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "case.json"), typeof json === "string" ? json : JSON.stringify(json));
  if (opts.commit1 !== false) await mkdir(join(dir, "commits", "1"), { recursive: true });
  if (opts.review !== undefined)
    await writeFile(join(dir, "review.json"), JSON.stringify(opts.review));
  return root;
}

const refuses = async (json: unknown, problem: RegExp, opts = {}) => {
  const root = await make(json, opts);
  await assert.rejects(loadMrCase(root, "r", "c"), (e: Error) => {
    assert.match(e.message, /^r\/c\/case\.json: /);
    assert.match(e.message, problem);
    return true;
  });
};
const withExpect = (over: object) => ({ ...VALID, expect: { ...VALID.expect, ...over } });

test("a valid case loads with its defaults", async () => {
  const c = await loadMrCase(await make(VALID), "r", "c");
  assert.equal(c.branch, "feature/ABC-1-x");
  assert.deepEqual(c.commits[1], { message: "Delete it", deleted: ["a.txt"] });
  assert.deepEqual(c.expect, { ticket: null, types: ["feat"], tests: [], testCommits: [] });
  assert.equal(c.config, null);
  assert.equal(c.review, null);
});

test("form and diagrams are read when present", async () => {
  const c = await loadMrCase(
    await make(
      withExpect({
        form: "short",
        deployment: true,
        diagrams: { approach: false, deployment: true },
      }),
    ),
    "r",
    "c",
  );
  assert.equal(c.expect.form, "short");
  assert.deepEqual(c.expect.diagrams, { approach: false, deployment: true });
  // diagrams without form
  const d = await loadMrCase(await make(withExpect({ diagrams: { before: false } })), "r", "c");
  assert.ok(!("form" in d.expect));
  assert.deepEqual(d.expect.diagrams, { before: false });
});

test("the config and a valid review are read", async () => {
  const root = await make(VALID);
  await writeFile(join(root, "r", "c", "config.yml"), "mr:\n  titleFormat: x\n");
  assert.equal((await loadMrCase(root, "r", "c")).config, "mr:\n  titleFormat: x\n");
  const review = JSON.parse(
    await (await import("node:fs/promises")).readFile(
      "src/core/review/vectors/standard.json",
      "utf8",
    ),
  );
  assert.ok((await loadMrCase(await make(VALID, { review }), "r", "c")).review !== null);
});

test("a case that is not well formed is refused", async () => {
  await refuses("{", /not valid JSON/);
  await refuses({ ...VALID, extra: 1 }, /unknown key extra/);
  await refuses({ ...VALID, branch: undefined }, /branch/);
  await refuses({ ...VALID, description: "a\nb" }, /description/);
  await refuses({ ...VALID, commits: [] }, /1 to 5/);
  await refuses({ ...VALID, commits: Array(6).fill({ message: "x" }) }, /1 to 5/);
  await refuses({ ...VALID, commits: [{ message: "x", other: 1 }] }, /unknown key other/);
  await refuses({ ...VALID, commits: [{ message: "x" }] }, /no commits\/1\/ folder/, {
    commit1: false,
  });
  await refuses(withExpect({ extra: 1 }), /expect: unknown key extra/);
  await refuses(withExpect({ types: [] }), /expect\.types/);
  await refuses(withExpect({ types: ["feature"] }), /expect\.types/);
  await refuses(
    withExpect({ ticket: { key: "A-1", from: "elsewhere", others: [] } }),
    /expect\.ticket/,
  );
  await refuses(withExpect({ tests: ["/abs.ts"] }), /expect\.tests/);
  await refuses(withExpect({ testCommits: [3] }), /expect\.testCommits/);
  await refuses(withExpect({ risk: "huge" }), /expect\.risk/);
  await refuses(withExpect({ deployment: "yes" }), /expect\.deployment/);
  await refuses(withExpect({ form: "medium" }), /expect\.form: must be short or full/);
  for (const diagrams of [[], {}, { after: true }, { approach: "yes" }]) {
    await refuses(withExpect({ diagrams }), /expect\.diagrams: must be an object/);
  }
  await refuses(
    withExpect({ diagrams: { approach: false, before: true } }),
    /expect\.diagrams\.before: true needs approach not false/,
  );
  await refuses(
    withExpect({ diagrams: { deployment: true } }),
    /expect\.diagrams\.deployment: true needs expect\.deployment true/,
  );
  await refuses(VALID, /not a valid review/, { review: { schemaVersion: "1.0" } });
});

test("a missing case.json is reported", async () => {
  const root = await mkdtemp(join(tmpdir(), "tars-mrcase-"));
  await mkdir(join(root, "r", "c"), { recursive: true });
  await assert.rejects(loadMrCase(root, "r", "c"), /r\/c\/case\.json: no case\.json/);
});

const TICKET = {
  schemaVersion: "1.0",
  tool: { name: "tars", version: "0.2.0" },
  key: "ABC-1",
  url: null,
  fetchedAt: "2026-12-18T10:30:00Z",
  summary: "A title",
  issueType: "Story",
  status: "To Do",
  labels: [],
  description: "Why.",
  truncated: false,
};
const WITH_TICKET = withExpect({
  ticket: { key: "ABC-1", from: "branch", others: [] },
  reason: "ticket",
});

async function ticketCase(json: unknown, ticket: unknown | null = TICKET): Promise<string> {
  const root = await make(json);
  if (ticket !== null) {
    await writeFile(join(root, "r", "c", "ticket.json"), JSON.stringify(ticket));
  }
  return root;
}

test("a case with a ticket record loads it and its reason", async () => {
  const c = await loadMrCase(await ticketCase(WITH_TICKET), "r", "c");
  assert.equal(c.ticket?.summary, "A title");
  assert.equal(c.expect.reason, "ticket");
  const plain = await loadMrCase(await make(VALID), "r", "c");
  assert.equal(plain.ticket, null);
  assert.equal(plain.expect.reason, undefined);
});

test("ticket.json and expect.reason go together; the key must be the expected one", async () => {
  const fails = async (root: string, problem: RegExp) =>
    assert.rejects(loadMrCase(root, "r", "c"), (e: Error) => {
      assert.match(e.message, /^r\/c\/case\.json: /);
      assert.match(e.message, problem);
      return true;
    });
  await fails(
    await ticketCase(withExpect({ ticket: { key: "ABC-1", from: "branch", others: [] } })),
    /ticket\.json needs expect\.reason/,
  );
  await fails(await ticketCase(WITH_TICKET, null), /expect\.reason needs a ticket\.json/);
  await fails(
    await ticketCase(WITH_TICKET, { ...TICKET, key: "ABC-2" }),
    /is not expect\.ticket\.key/,
  );
  await fails(await ticketCase(WITH_TICKET, { ...TICKET, key: "" }), /ticket\.json: /);
  await fails(
    await ticketCase(withExpect({ ...WITH_TICKET.expect, reason: "other" })),
    /expect\.reason: must be ticket or task-only/,
  );
});
