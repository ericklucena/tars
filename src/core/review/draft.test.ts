import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Resolved } from "../guidelines/types.ts";
import type { Target } from "../target/resolve.ts";
import { buildReview, type Draft, type DraftFinding, localIso, sortFindings } from "./draft.ts";
import { validateReview } from "./validate.ts";

const finding = (over: Partial<DraftFinding> & { file?: string; line?: number }): DraftFinding => {
  const { file = "a.ts", line, ...rest } = over;
  return {
    severity: "minor",
    area: "general",
    title: "t",
    detail: "d",
    location:
      line === undefined
        ? { file }
        : { file, startLine: line, endLine: line, side: "new" as const },
    evidence: "e",
    confidence: "high",
    rule: "baseline/general",
    ...rest,
  };
};

const target: Target = {
  root: "/abs/project",
  kind: "branch",
  label: "feature/x",
  branch: "feature/x",
  refs: {
    base: "origin/main",
    head: "feature/x",
    baseSha: "1".repeat(40),
    startSha: "2".repeat(40),
    headSha: "3".repeat(40),
  },
  commits: [{ sha: "3".repeat(40), subject: "x" }],
  files: [{ path: "a.ts", status: "modified", additions: 1, deletions: 0, binary: false }],
  stats: { files: 1, additions: 1, deletions: 0 },
  warnings: ["working tree has uncommitted changes; they are not part of this target"],
};

const layers: Resolved["layers"] = [
  {
    layer: "project",
    sources: [
      {
        layer: "project",
        id: "AGENTS.md",
        path: "/abs/project/AGENTS.md",
        bytes: 9,
        kind: "agents",
      },
      {
        layer: "project",
        id: ".claude/rules/api.md",
        path: "/abs/project/.claude/rules/api.md",
        bytes: 9,
        kind: "claude",
        paths: ["src/api/**"],
      },
    ],
  },
  {
    layer: "stack",
    sources: [
      {
        layer: "stack",
        id: "tars:profiles/react-vite/hooks.md",
        path: "/tars/profiles/react-vite/hooks.md",
        bytes: 5,
        profile: "react-vite",
      },
    ],
  },
  {
    layer: "baseline",
    sources: [
      {
        layer: "baseline",
        id: "tars:profiles/baseline/general.md",
        path: "/tars/profiles/baseline/general.md",
        bytes: 5,
      },
    ],
  },
];

const draft = (over: Partial<Draft> = {}): Draft => ({
  level: "standard",
  headline: "One thing.",
  findings: [finding({ line: 3 })],
  dropped: 0,
  ...over,
});

const build = (d: Draft, now = new Date(2026, 11, 10, 14, 30, 5)) =>
  buildReview({
    draft: d,
    target,
    scope: [],
    context: { stacks: ["react-vite"], layers, warnings: ["guidelines.extra: not found: x.md"] },
    version: "0.3.0",
    now,
  });

test("ids follow the sort: severity, file, line (whole file first), title; ties keep draft order", () => {
  const input = [
    finding({ severity: "nit", title: "n" }),
    finding({ severity: "minor", file: "b.ts", line: 1, title: "b1" }),
    finding({ severity: "minor", file: "a.ts", line: 9, title: "a9" }),
    finding({ severity: "minor", file: "a.ts", title: "a whole" }),
    finding({ severity: "blocker", file: "z.ts", line: 1, title: "z" }),
    finding({ severity: "minor", file: "a.ts", line: 9, title: "a9", detail: "second" }),
    finding({ severity: "minor", file: "a.ts", line: 9, title: "a8" }),
  ];
  const sorted = sortFindings(input);
  assert.deepEqual(
    sorted.map((f) => f.title),
    ["z", "a whole", "a8", "a9", "a9", "b1", "n"],
  );
  assert.equal(sorted[3]?.detail, "d");
  assert.equal(sorted[4]?.detail, "second");
  const review = build(draft({ findings: input }));
  assert.deepEqual(
    review.findings.map((f) => f.id),
    ["F1", "F2", "F3", "F4", "F5", "F6", "F7"],
  );
});

test("the sort does not change its input", () => {
  const input = [finding({ severity: "nit" }), finding({ severity: "blocker" })];
  sortFindings(input);
  assert.equal(input[0]?.severity, "nit");
});

test("counts, verification and ticket alignment follow the level", () => {
  const findings = [finding({ severity: "blocker" }), finding({ severity: "nit" }), finding({})];
  const standard = build(draft({ findings, dropped: 2 }));
  assert.deepEqual(standard.summary.counts, { blocker: 1, major: 0, minor: 1, nit: 1 });
  assert.deepEqual(standard.verification, { ran: true, dropped: 2 });
  assert.deepEqual(standard.ticketAlignment, { status: "not-run" });
  const quick = build(draft({ level: "quick", findings: [], dropped: 0 }));
  assert.deepEqual(quick.verification, { ran: false, dropped: 0 });
  assert.deepEqual(quick.ticketAlignment, { status: "not-run" });
  const deep = build(draft({ level: "deep" }));
  assert.deepEqual(deep.ticketAlignment, {
    status: "skipped",
    reason: "the review did not record a ticket check",
  });
});

test("ticket alignment: a standard draft takes a skipped or checked entry; without one it is not-run", () => {
  assert.deepEqual(
    build(
      draft({
        level: "standard",
        ticketAlignment: {
          status: "skipped",
          reason: "Tickets are not read: Jira rejected the token.",
        },
      }),
    ).ticketAlignment,
    { status: "skipped", reason: "Tickets are not read: Jira rejected the token." },
  );
  const checked = buildWith(
    draft({
      level: "standard",
      ticketAlignment: { status: "checked", compared: ["one"], mismatches: [] },
    }),
    TICKET,
  );
  assert.deepEqual(checked.ticketAlignment, {
    status: "checked",
    ticket: TICKET,
    compared: ["one"],
    mismatches: [],
  });
  assert.deepEqual(build(draft({ level: "standard" })).ticketAlignment, { status: "not-run" });
  assert.deepEqual(build(draft({ level: "quick", findings: [] })).ticketAlignment, {
    status: "not-run",
  });
});

test("the target loses root, commits and warnings; sources lose path and bytes", () => {
  const review = build(draft());
  assert.ok(!("root" in review.target));
  assert.ok(!("commits" in review.target));
  assert.ok(!("warnings" in review.target));
  assert.equal(review.target.kind, "branch");
  assert.deepEqual(review.context.sources, [
    { layer: "project", id: "AGENTS.md", kind: "agents" },
    { layer: "project", id: ".claude/rules/api.md", kind: "claude", paths: ["src/api/**"] },
    { layer: "stack", id: "tars:profiles/react-vite/hooks.md", profile: "react-vite" },
    { layer: "baseline", id: "tars:profiles/baseline/general.md" },
  ]);
  assert.deepEqual(review.context.stacks, ["react-vite"]);
});

test("warnings: the target's first, then the context's", () => {
  assert.deepEqual(build(draft()).warnings, [
    "working tree has uncommitted changes; they are not part of this target",
    "guidelines.extra: not found: x.md",
  ]);
});

test("notReviewed: the scope's entries and the draft's, merged and sorted by path", () => {
  assert.deepEqual(build(draft()).coverage, { notReviewed: [] });
  const mine = [{ path: "src/z.ts", reason: "not-reached" as const, detail: "chunk 2" }];
  const scope = [
    { path: "yarn.lock", reason: "ignored" as const, detail: "**/*.lock" },
    { path: "a.png", reason: "binary" as const },
  ];
  const review = buildReview({
    draft: draft({ notReviewed: mine }),
    target,
    scope,
    context: { stacks: [], layers: [], warnings: [] },
    version: "0.3.0",
    now: new Date(),
  });
  assert.deepEqual(
    review.coverage.notReviewed.map((n) => n.path),
    ["a.png", "src/z.ts", "yarn.lock"],
  );
  assert.deepEqual(validateReview(review), []);
});

test("a built review validates, and so does one with no findings", () => {
  assert.deepEqual(validateReview(build(draft())), []);
  assert.deepEqual(validateReview(build(draft({ findings: [] }))), []);
});

test("the findings of each vector, without ids, build a valid review", () => {
  for (const name of ["full", "standard", "quick-empty", "related"]) {
    const vector = JSON.parse(readFileSync(`src/core/review/vectors/${name}.json`, "utf8"));
    const findings = vector.findings.map(({ id: _id, ...f }: { id: string }) => f);
    const review = buildReview({
      draft: { level: vector.level, headline: vector.summary.headline, findings, dropped: 0 },
      target: { ...target, ...vector.target, root: "/r", commits: [], warnings: [] },
      scope: [],
      context: { stacks: vector.context.stacks, layers: [], warnings: [] },
      version: "0.3.0",
      now: new Date(),
    });
    assert.deepEqual(validateReview(review), [], name);
    assert.deepEqual(review.summary.counts, vector.summary.counts, name);
  }
});

const PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;

test("localIso: seconds and an offset, never Z, the same instant", () => {
  const now = new Date(2026, 11, 10, 14, 30, 5);
  const iso = localIso(now);
  assert.match(iso, PATTERN);
  assert.equal(new Date(iso).getTime(), now.getTime());
});

test("localIso in zones with whole, half-hour and negative offsets", () => {
  const expected: Record<string, string> = {
    UTC: "2026-12-10T17:30:05+00:00",
    "Asia/Kolkata": "2026-12-10T23:00:05+05:30",
    "America/St_Johns": "2026-12-10T14:00:05-03:30",
    "America/Sao_Paulo": "2026-12-10T14:30:05-03:00",
  };
  const script = `
    import { localIso } from ${JSON.stringify(new URL("./draft.ts", import.meta.url).href)};
    process.stdout.write(localIso(new Date(Date.UTC(2026, 11, 10, 17, 30, 5))));
  `;
  for (const [tz, iso] of Object.entries(expected)) {
    const out = execFileSync(process.execPath, ["--input-type=module", "--eval", script], {
      encoding: "utf8",
      env: { ...process.env, TZ: tz },
    });
    assert.equal(out, iso, tz);
  }
});

const TICKET = {
  key: "ABC-123",
  url: "https://example.invalid/browse/ABC-123",
  summary: "Add a code",
};

const buildWith = (d: Draft, ticket?: typeof TICKET) =>
  buildReview({
    draft: d,
    target,
    scope: [],
    context: { stacks: [], layers, warnings: [] },
    version: "0.3.0",
    now: new Date(2026, 11, 10),
    ticket,
  });

test("ticket alignment: a skipped draft keeps its reason; a checked one takes the ticket from the record", () => {
  const skipped = build(
    draft({
      level: "deep",
      ticketAlignment: { status: "skipped", reason: "Tickets are not read: no Jira credentials." },
    }),
  );
  assert.deepEqual(skipped.ticketAlignment, {
    status: "skipped",
    reason: "Tickets are not read: no Jira credentials.",
  });
  const review = buildWith(
    draft({
      level: "deep",
      ticketAlignment: {
        status: "checked",
        compared: ["one", "two"],
        mismatches: [
          { kind: "beyond", title: "b", detail: "d" },
          { kind: "unmet", title: "u2", detail: "d", criterion: "two" },
          { kind: "partial", title: "p", detail: "d", criterion: "one" },
          { kind: "unmet", title: "u1", detail: "d", criterion: "one" },
        ],
      },
    }),
    TICKET,
  );
  const a = review.ticketAlignment;
  assert.equal(a.status, "checked");
  if (a.status !== "checked") return;
  assert.deepEqual(a.ticket, TICKET);
  assert.deepEqual(a.compared, ["one", "two"]);
  assert.deepEqual(
    a.mismatches.map((m) => `${m.id} ${m.kind} ${m.title}`),
    ["M1 unmet u2", "M2 unmet u1", "M3 partial p", "M4 beyond b"],
  );
  assert.deepEqual(validateReview(review), []);
});

test("ticket alignment: mismatches change neither the counts nor the findings", () => {
  const review = buildWith(
    draft({
      level: "deep",
      findings: [finding({ severity: "minor" })],
      ticketAlignment: {
        status: "checked",
        compared: ["one"],
        mismatches: [{ kind: "unmet", title: "u", detail: "d", criterion: "one" }],
      },
    }),
    TICKET,
  );
  assert.deepEqual(review.summary.counts, { blocker: 0, major: 0, minor: 1, nit: 0 });
  assert.equal(review.findings.length, 1);
});

test("ticket alignment: a checked draft without the ticket is a bug and throws", () => {
  assert.throws(
    () =>
      buildWith(
        draft({
          level: "deep",
          ticketAlignment: { status: "checked", compared: ["one"], mismatches: [] },
        }),
      ),
    /needs the ticket record/,
  );
});
