import assert from "node:assert/strict";
import { test } from "node:test";
import { slugify, timestamp } from "./slug.ts";

test("slugify", () => {
  assert.equal(slugify("feature/ABC-123 Login (v2)"), "feature-abc-123-login-v2");
  assert.equal(slugify("Café über"), "cafe-uber");
  assert.equal(slugify("mr-482"), "mr-482");
  assert.equal(slugify("main..HEAD~3"), "main-head-3");
});

test("slugify: nothing left gives output", () => {
  for (const label of ["", "---", "日本", "  /  "]) assert.equal(slugify(label), "output", label);
});

test("slugify: cut to 60 characters with no trailing dash", () => {
  assert.equal(slugify("a".repeat(100)), "a".repeat(60));
  const cut = slugify(`${"a".repeat(59)} b`);
  assert.equal(cut, "a".repeat(59));
  assert.ok(!cut.endsWith("-"));
});

test("timestamp is local time, zero-padded", () => {
  const was = process.env.TZ;
  try {
    const at = new Date("2026-12-10T14:30:05.789Z");
    process.env.TZ = "UTC";
    assert.equal(timestamp(at), "2026-12-10T14-30-05");
    process.env.TZ = "America/Sao_Paulo";
    assert.equal(timestamp(at), "2026-12-10T11-30-05");
    process.env.TZ = "Australia/Sydney";
    assert.equal(timestamp(at), "2026-12-11T01-30-05");
    process.env.TZ = "UTC";
    assert.equal(timestamp(new Date("2026-01-02T03:04:05Z")), "2026-01-02T03-04-05");
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});
