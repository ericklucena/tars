import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeConfig } from "../config/merge.ts";
import type { Context } from "../context.ts";
import { renderStatus, type TicketInfo, type TicketsInfo } from "./render.ts";

const opts = {
  version: "1.2.3",
  home: "/home/u",
  personalPath: "/home/u/.config/tars/config.yml",
  ticket: { ticket: null } as TicketInfo,
  tickets: { state: "ok" } as TicketsInfo,
};

function context(over: Partial<Context> = {}, project?: object, personal?: object): Context {
  const { config, origin } = mergeConfig(personal, project);
  return {
    root: "/work/app",
    files: {
      personal: personal ? opts.personalPath : null,
      project: project ? "/work/app/.tars/config.yml" : null,
    },
    config,
    origin,
    stacks: { source: "detected", stacks: [] },
    layers: [
      { layer: "project", sources: [] },
      { layer: "stack", sources: [] },
      { layer: "baseline", sources: [] },
    ],
    warnings: [],
    ...over,
  };
}

const src = (layer: "project" | "stack" | "baseline", id: string, extra: object = {}) => ({
  layer,
  id,
  path: `/abs/${id}`,
  bytes: 1,
  ...extra,
});

test("settings table: every key, origins, unset keys, escaping", () => {
  const out = renderStatus(
    context(
      {},
      { voice: { humor: 90 }, mr: { titleFormat: "{key} | {summary}" } },
      { review: { defaultLevel: "deep" } },
    ),
    opts,
  );
  const rows = out.split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| Setting"));
  assert.equal(rows.length, 14);
  assert.ok(rows.includes("| voice.humor | 90 | project |"));
  assert.ok(rows.includes("| review.defaultLevel | deep | personal |"));
  assert.ok(rows.includes("| review.renderers | chat, md | default |"));
  assert.ok(rows.includes("| review.open | none | default |"));
  assert.ok(rows.includes("| vcs.url | unset | default |"));
  assert.ok(
    rows.includes("| review.ignore | `**/generated/**`, `**/*.lock`, `**/dist/**` | default |"),
  );
  assert.ok(rows.includes("| tracker.keyPattern | `[A-Z][A-Z0-9]+-\\d+` | default |"));
  assert.ok(rows.includes("| mr.titleFormat | `{key} \\| {summary}` | project |"));
  assert.ok(!out.includes("| version"));
});

test("an empty list is shown as none; a backtick in a value gets a longer fence", () => {
  const out = renderStatus(
    context({}, { guidelines: { extra: [] }, mr: { titleFormat: "{key} `{type}`" } }),
    opts,
  );
  assert.ok(out.includes("| guidelines.extra | none | project |"));
  assert.ok(out.includes("| mr.titleFormat | `` {key} `{type}` `` | project |"));
});

test("config files: shown with a ~ path, and (none) when absent", () => {
  assert.match(
    renderStatus(context(), opts),
    /Config files: personal `~\/\.config\/tars\/config\.yml` \(none\), project `\.tars\/config\.yml` \(none\)\n/,
  );
  const both = renderStatus(context({}, { voice: { humor: 1 } }, { voice: { humor: 2 } }), opts);
  assert.match(
    both,
    /Config files: personal `~\/\.config\/tars\/config\.yml`, project `\.tars\/config\.yml`\n/,
  );
});

test("stacks: detected with markers, from config, none", () => {
  const detected = renderStatus(
    context({
      stacks: {
        source: "detected",
        stacks: [
          { name: "alpha", markers: ["a/build.xml", "build.xml"] },
          { name: "beta", markers: ["web/manifest.json"] },
        ],
      },
    }),
    opts,
  );
  assert.match(
    detected,
    /\*\*Stacks\*\* \(detected\): alpha \(`a\/build\.xml`, `build\.xml`\), beta \(`web\/manifest\.json`\)\n/,
  );
  const configured = renderStatus(
    context({ stacks: { source: "config", stacks: [{ name: "alpha", markers: [] }] } }),
    opts,
  );
  assert.match(configured, /\*\*Stacks\*\* \(from config\): alpha\n/);
  assert.match(renderStatus(context(), opts), /\*\*Stacks:\*\* none detected\n/);
});

test("guidelines: layers with counts, rule paths, empty project layer", () => {
  const out = renderStatus(
    context({
      layers: [
        {
          layer: "project",
          sources: [
            src("project", "AGENTS.md"),
            src("project", ".claude/rules/api.md", { paths: ["a/**/*.alpha", "b/*.alpha"] }),
          ],
        },
        {
          layer: "stack",
          sources: [
            src("stack", "x1", { profile: "alpha" }),
            src("stack", "x2", { profile: "alpha" }),
            src("stack", "x3", { profile: "beta" }),
          ],
        },
        { layer: "baseline", sources: [src("baseline", "b1"), src("baseline", "b2")] },
      ],
    }),
    opts,
  );
  assert.match(
    out,
    /^- project \(2\): `AGENTS\.md`, `\.claude\/rules\/api\.md` \(only `a\/\*\*\/\*\.alpha`, `b\/\*\.alpha`\)$/m,
  );
  assert.match(out, /^- stack \(3\): alpha \(2\), beta \(1\)$/m);
  assert.match(out, /^- baseline \(2\)$/m);
  const empty = renderStatus(context(), opts);
  assert.match(empty, /^- project \(0\)$/m);
  assert.match(empty, /^- stack \(0\)$/m);
});

test("warnings: absent, or listed once each at the end", () => {
  assert.ok(!renderStatus(context(), opts).includes("Warnings:"));
  const out = renderStatus(
    context({ warnings: ["guidelines.extra: not found: a.md", "second"] }),
    opts,
  );
  assert.ok(out.endsWith("\nWarnings:\nguidelines.extra: not found: a.md\nsecond\n"));
});

test("header: version and root; the text ends with one newline", () => {
  const out = renderStatus(context(), opts);
  assert.ok(out.startsWith("**TARS 1.2.3** · `/work/app`\n\n| Setting | Value | From |\n"));
  assert.ok(out.endsWith("\n") && !out.endsWith("\n\n"));
});

test("the ticket line: with a link, without one, with others, none, and an error", () => {
  const line = (ticket: TicketInfo): string | undefined =>
    renderStatus(context(), { ...opts, ticket })
      .split("\n")
      .find((l) => l.startsWith("**Ticket:**"));
  const t = { key: "ABC-1", url: null, from: "commit" as const, others: [] };
  assert.equal(
    line({ ticket: { ...t, url: "https://x.test/browse/ABC-1", from: "branch" } }),
    "**Ticket:** ABC-1 (from the branch) https://x.test/browse/ABC-1",
  );
  assert.equal(line({ ticket: t }), "**Ticket:** ABC-1 (from a commit)");
  assert.equal(
    line({ ticket: { ...t, others: ["ABC-2", "ABC-3"] } }),
    "**Ticket:** ABC-1 (from a commit); also named: ABC-2, ABC-3",
  );
  assert.equal(line({ ticket: null }), "**Ticket:** none found in the branch name or its commits");
  assert.equal(
    line({ error: "HEAD is detached; use --range or --worktree" }),
    "**Ticket:** no branch to read: HEAD is detached; use --range or --worktree",
  );
  assert.equal(
    line({ error: "not a git repository: /w/my_app" }),
    "**Ticket:** no branch to read: `not a git repository: /w/my_app`",
  );
  assert.equal(line({ ticket: { ...t, key: "A_B-1" } }), "**Ticket:** `A_B-1` (from a commit)");
});

test("the ticket line sits between the stacks and the tickets line, then the guidelines", () => {
  const lines = renderStatus(context(), opts).split("\n");
  const at = lines.findIndex((l) => l.startsWith("**Ticket:**"));
  assert.ok(lines[at - 2]?.startsWith("**Stacks"));
  assert.ok(lines[at + 2]?.startsWith("**Tickets:**"));
  assert.equal(lines[at + 4], "**Guidelines**, highest precedence first:");
});

test("the tickets line: credentials found, absent, readable by others, and invalid", () => {
  const line = (tickets: TicketsInfo): string | undefined =>
    renderStatus(context(), { ...opts, tickets })
      .split("\n")
      .find((l) => l.startsWith("**Tickets:**"));
  assert.equal(
    line({ state: "ok" }),
    "**Tickets:** can be read (Jira credentials found; the token is checked when a ticket is read)",
  );
  assert.equal(
    line({ state: "no-credentials" }),
    "**Tickets:** not read: no Jira credentials. See the Jira setup in the README.",
  );
  assert.equal(
    line({ state: "credentials-unsafe", path: "/home/u/.config/tars/jira-credentials.json" }),
    "**Tickets:** not read: the credentials file is readable by other users. Run chmod 600 `/home/u/.config/tars/jira-credentials.json`.",
  );
  assert.equal(
    line({ state: "credentials-invalid" }),
    "**Tickets:** not read: the credentials file is not valid. See the Jira setup in the README.",
  );
});

test("the tickets line holds no email address or cloud id", () => {
  for (const tickets of [
    { state: "ok" },
    { state: "no-credentials" },
    { state: "credentials-unsafe", path: "/home/u/.config/tars/jira-credentials.json" },
    { state: "credentials-invalid" },
  ] as TicketsInfo[]) {
    const out = renderStatus(context(), { ...opts, tickets });
    assert.ok(
      !/@|[0-9a-f]{8}-[0-9a-f]{4}-/i.test(
        out.split("\n").find((l) => l.startsWith("**Tickets:**")) ?? "",
      ),
    );
  }
});
