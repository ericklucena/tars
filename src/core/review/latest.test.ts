import assert from "node:assert/strict";
import { test } from "node:test";
import { target } from "../mr/test-data.ts";
import { makeRepo, put } from "../target/test-repo.ts";
import { latestReview, MAX_REVIEWS_READ } from "./latest.ts";

const T = target();

function review(
  over: Record<string, unknown> = {},
  counts = { blocker: 0, major: 0, minor: 0, nit: 0 },
) {
  return JSON.stringify({
    level: "standard",
    createdAt: "2026-12-10T14:30:05+01:00",
    target: { kind: "branch", refs: { baseSha: T.refs.baseSha, headSha: T.refs.headSha } },
    summary: { counts },
    ...over,
  });
}

const at = (name: string) => `.tars/reviews/${name}.json`;

test("no reviews folder: null", async () => {
  assert.equal(await latestReview(makeRepo(), T), null);
});

test("a matching review: its file, level, time and what it left open", async () => {
  const dir = makeRepo();
  put(dir, at("2026-12-10T14-30-05-x"), review({}, { blocker: 1, major: 2, minor: 3, nit: 0 }));
  assert.deepEqual(await latestReview(dir, T), {
    file: at("2026-12-10T14-30-05-x"),
    level: "standard",
    createdAt: "2026-12-10T14:30:05+01:00",
    open: { blocker: 1, major: 2 },
  });
});

test("two matching reviews: the newer", async () => {
  const dir = makeRepo();
  put(dir, at("2026-12-10T14-30-05-x"), review({ level: "quick" }));
  put(
    dir,
    at("2026-12-11T09-00-00-x"),
    review({ level: "deep", createdAt: "2026-12-11T09:00:00+01:00" }),
  );
  assert.equal((await latestReview(dir, T))?.level, "deep");
});

test("a same-second review with a -2 suffix is the newer by its own time", async () => {
  const dir = makeRepo();
  put(
    dir,
    at("2026-12-11T09-00-00-x"),
    review({ level: "quick", createdAt: "2026-12-11T09:00:00+01:00" }),
  );
  put(
    dir,
    at("2026-12-11T09-00-00-x-2"),
    review({ level: "deep", createdAt: "2026-12-11T09:00:01+01:00" }),
  );
  assert.equal((await latestReview(dir, T))?.level, "deep");
});

test("a newer review of other commits is skipped", async () => {
  const dir = makeRepo();
  put(dir, at("2026-12-10T14-30-05-x"), review({ level: "quick" }));
  put(
    dir,
    at("2026-12-12T09-00-00-x"),
    review({
      target: { kind: "branch", refs: { baseSha: T.refs.baseSha, headSha: "9".repeat(40) } },
    }),
  );
  assert.equal((await latestReview(dir, T))?.level, "quick");
});

test("another kind of target, the same hashes: not a match", async () => {
  const dir = makeRepo();
  put(
    dir,
    at("a"),
    review({
      target: { kind: "range", refs: { baseSha: T.refs.baseSha, headSha: T.refs.headSha } },
    }),
  );
  assert.equal(await latestReview(dir, T), null);
});

test("a working tree never matches, whatever is saved", async () => {
  const dir = makeRepo();
  put(dir, at("a"), review());
  assert.equal(
    await latestReview(dir, target({ kind: "worktree", refs: { ...T.refs, headSha: null } })),
    null,
  );
  assert.equal(await latestReview(dir, target({ refs: { ...T.refs, headSha: null } })), null);
});

test("files that are not usable are skipped", async () => {
  const dir = makeRepo();
  put(dir, at("2026-12-12T09-00-00-a"), "not json");
  put(dir, at("2026-12-12T08-00-00-b"), "{}");
  put(dir, at("2026-12-12T07-00-00-c"), review({ level: "thorough" }));
  put(dir, at("2026-12-12T06-00-00-d"), review({ createdAt: "yesterday" }));
  put(dir, ".tars/reviews/2026-12-12T05-00-00-e.md", "# not a json file");
  put(dir, at("2026-12-10T14-30-05-ok"), review());
  assert.equal((await latestReview(dir, T))?.file, at("2026-12-10T14-30-05-ok"));
});

test("a missing count is zero", async () => {
  const dir = makeRepo();
  put(dir, at("a"), review({ summary: {} }));
  assert.deepEqual((await latestReview(dir, T))?.open, { blocker: 0, major: 0 });
});

test(`only the ${MAX_REVIEWS_READ} newest files are read`, async () => {
  const dir = makeRepo();
  put(dir, at("2026-01-01T00-00-00-old"), review());
  for (let i = 0; i < MAX_REVIEWS_READ; i++) {
    put(
      dir,
      at(
        `2026-12-${String(10 + (i % 10)).padStart(2, "0")}T00-00-${String(i).padStart(2, "0")}-other`,
      ),
      review({
        target: { kind: "branch", refs: { baseSha: "0".repeat(40), headSha: "0".repeat(40) } },
      }),
    );
  }
  assert.equal(await latestReview(dir, T), null);
});
