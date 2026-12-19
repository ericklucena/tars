import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { validateTicketRecord } from "../../core/tickets/validate.ts";
import { createJiraReader } from "./client.ts";

const TOKEN = "test-token-9f3a";
const EMAIL = "me@example.invalid";
const CLOUD = "11111111-2222-3333-4444-555555555555";
const NOW = new Date(2026, 11, 18, 10, 30, 0);

interface Fake {
  base: string;
  seen: IncomingMessage[];
  close(): Promise<void>;
}

async function fake(
  handler: (req: IncomingMessage, res: import("node:http").ServerResponse) => void,
): Promise<Fake> {
  const seen: IncomingMessage[] = [];
  const server: Server = createServer((req, res) => {
    seen.push(req);
    handler(req, res);
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  return {
    base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    seen,
    close: () =>
      new Promise((ok) => {
        server.closeAllConnections();
        server.close(() => ok());
      }),
  };
}

const reply =
  (status: number, body: string, headers: Record<string, string> = {}) =>
  (_req: IncomingMessage, res: import("node:http").ServerResponse) => {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(body);
  };

const issue = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    id: "10001",
    key: "ABC-123",
    fields: {
      summary: "Add discount code",
      issuetype: { name: "Story" },
      status: { name: "In Progress" },
      labels: ["checkout", "pricing"],
      description: JSON.parse(readFileSync("src/tracker/jira/vectors/real-shape.adf.json", "utf8")),
      ...over,
    },
  });

async function readWith(
  f: Fake,
  key = "ABC-123",
  extra: { timeoutMs?: number; acceptanceField?: string } = {},
): ReturnType<ReturnType<typeof createJiraReader>["read"]> {
  return createJiraReader({
    credentials: { email: EMAIL, token: TOKEN, cloudId: CLOUD },
    url: (k) => `https://example.invalid/browse/${k}`,
    version: "0.2.0",
    now: () => NOW,
    apiBase: f.base,
    ...extra,
  }).read(key);
}

async function withFake<T>(
  handler: Parameters<typeof fake>[0],
  body: (f: Fake) => Promise<T>,
): Promise<T> {
  const f = await fake(handler);
  try {
    return await body(f);
  } finally {
    await f.close();
  }
}

test("a 200 gives a valid record from the issue, with the request as specified", async () => {
  await withFake(reply(200, issue()), async (f) => {
    const out = await readWith(f);
    assert.equal(out.state, "read");
    if (out.state !== "read") return;
    assert.deepEqual(validateTicketRecord(out.record), []);
    assert.equal(out.record.key, "ABC-123");
    assert.equal(out.record.url, "https://example.invalid/browse/ABC-123");
    assert.equal(out.record.summary, "Add discount code");
    assert.equal(out.record.issueType, "Story");
    assert.equal(out.record.status, "In Progress");
    assert.deepEqual(out.record.labels, ["checkout", "pricing"]);
    assert.equal(
      out.record.description,
      readFileSync("src/tracker/jira/vectors/real-shape.txt", "utf8").trimEnd(),
    );
    assert.equal(out.record.truncated, false);
    assert.equal(f.seen.length, 1);
    const req = f.seen[0] as IncomingMessage;
    assert.equal(req.method, "GET");
    assert.equal(
      req.url,
      `/ex/jira/${CLOUD}/rest/api/3/issue/ABC-123?fields=summary,description,issuetype,status,labels`,
    );
    assert.equal(
      req.headers.authorization,
      `Basic ${Buffer.from(`${EMAIL}:${TOKEN}`).toString("base64")}`,
    );
    assert.equal(req.headers.accept, "application/json");
  });
});

test("the key is encoded in the address", async () => {
  await withFake(reply(200, issue()), async (f) => {
    await readWith(f, "A/../B?x=1#2");
    assert.equal(
      (f.seen[0] as IncomingMessage).url?.split("?")[0],
      `/ex/jira/${CLOUD}/rest/api/3/issue/A%2F..%2FB%3Fx%3D1%232`,
    );
  });
});

test("401 is rejected, and a 404 of either body is not-found", async () => {
  await withFake(reply(401, '{"code":401,"message":"Unauthorized"}'), async (f) => {
    assert.deepEqual(await readWith(f), { state: "rejected" });
  });
  await withFake(
    reply(404, '{"errorMessages":["Issue does not exist"],"errors":{}}'),
    async (f) => {
      assert.deepEqual(await readWith(f), { state: "not-found" });
    },
  );
  await withFake(
    reply(404, '{"timestamp":"t","status":404,"error":"Not Found","message":"x","path":"/p"}'),
    async (f) => assert.deepEqual(await readWith(f), { state: "not-found" }),
  );
});

test("other statuses are unreachable with the number", async () => {
  for (const status of [403, 429, 500, 503]) {
    await withFake(reply(status, "{}"), async (f) => {
      assert.deepEqual(await readWith(f), { state: "unreachable", reason: `HTTP ${status}` });
    });
  }
});

test("a redirect is not followed", async () => {
  await withFake(reply(302, "", { location: "http://127.0.0.1:1/elsewhere" }), async (f) => {
    assert.deepEqual(await readWith(f), { state: "unreachable", reason: "HTTP 302" });
    assert.equal(f.seen.length, 1);
  });
});

test("a slow reply times out", async () => {
  await withFake(
    () => undefined,
    async (f) => {
      assert.deepEqual(await readWith(f, "ABC-123", { timeoutMs: 50 }), {
        state: "unreachable",
        reason: "timed out",
      });
    },
  );
});

test("a closed connection and a closed port are network errors", async () => {
  await withFake(
    (req) => req.socket.destroy(),
    async (f) => {
      assert.deepEqual(await readWith(f), { state: "unreachable", reason: "network error" });
    },
  );
  const f = await fake(reply(200, "{}"));
  await f.close();
  assert.deepEqual(await readWith(f), { state: "unreachable", reason: "network error" });
});

test("a 200 that is not a JSON object is an unexpected reply", async () => {
  for (const body of ["<html></html>", "[]", "null", '"text"']) {
    await withFake(reply(200, body), async (f) => {
      assert.deepEqual(
        await readWith(f),
        { state: "unreachable", reason: "unexpected reply" },
        body,
      );
    });
  }
});

test("missing fields still give a record", async () => {
  await withFake(reply(200, "{}"), async (f) => {
    const out = await readWith(f);
    assert.equal(out.state, "read");
    if (out.state !== "read") return;
    assert.equal(out.record.summary, "");
    assert.equal(out.record.issueType, "unknown");
    assert.equal(out.record.status, "unknown");
    assert.deepEqual(out.record.labels, []);
    assert.equal(out.record.description, "");
  });
  await withFake(
    reply(200, issue({ labels: "x", description: 5, issuetype: null, status: [] })),
    async (f) => {
      const out = await readWith(f);
      assert.equal(out.state, "read");
      if (out.state !== "read") return;
      assert.deepEqual(out.record.labels, []);
      assert.equal(out.record.description, "");
      assert.equal(out.record.issueType, "unknown");
    },
  );
});

test("a long description is cut and marked", async () => {
  const doc = {
    type: "doc",
    version: 1,
    content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(7000) }] }],
  };
  await withFake(reply(200, issue({ description: doc })), async (f) => {
    const out = await readWith(f);
    assert.equal(out.state, "read");
    if (out.state !== "read") return;
    assert.equal(out.record.truncated, true);
    assert.equal(Array.from(out.record.description).length, 6000);
  });
});

test("the token and the email are in no outcome", async () => {
  const bodies: Array<[number, string]> = [
    [200, issue()],
    [401, "{}"],
    [404, "{}"],
    [500, "x"],
  ];
  for (const [status, body] of bodies) {
    await withFake(reply(status, body), async (f) => {
      const text = JSON.stringify(await readWith(f)).replace(/"(?:email|token)"/g, "");
      assert.ok(!text.includes(TOKEN) && !text.includes(EMAIL) && !text.includes(CLOUD), text);
    });
  }
});

test("a configured acceptance field is requested and its text lands in acceptance", async () => {
  const adf = {
    type: "doc",
    version: 1,
    content: [{ type: "paragraph", content: [{ type: "text", text: "Tests moved" }] }],
  };
  await withFake(reply(200, issue({ customfield_10122: adf })), async (f) => {
    const out = await readWith(f, "ABC-123", { acceptanceField: "customfield_10122" });
    assert.equal(out.state, "read");
    if (out.state !== "read") return;
    assert.equal(out.record.acceptance, "Tests moved");
    assert.deepEqual(validateTicketRecord(out.record), []);
    assert.ok((f.seen[0] as IncomingMessage).url?.endsWith("status,labels,customfield_10122"));
  });
});

test("a blank, plain-string or missing acceptance field is handled", async () => {
  for (const [value, want] of [
    [null, ""],
    ["Plain text", "Plain text"],
    [undefined, ""],
    [7, ""],
  ] as const) {
    await withFake(reply(200, issue({ customfield_10122: value })), async (f) => {
      const out = await readWith(f, "ABC-123", { acceptanceField: "customfield_10122" });
      if (out.state !== "read") throw new Error(out.state);
      assert.equal(out.record.acceptance, want);
    });
  }
});

test("without an acceptance field the request and the record are as before", async () => {
  await withFake(reply(200, issue({ customfield_10122: "ignored" })), async (f) => {
    const out = await readWith(f);
    if (out.state !== "read") throw new Error(out.state);
    assert.equal(out.record.acceptance, "");
  });
});
