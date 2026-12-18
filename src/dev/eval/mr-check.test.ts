import assert from "node:assert/strict";
import { test } from "node:test";
import { er, sequence } from "../../core/mr/diagram-data.ts";
import { renderMrChat } from "../../core/mr/render/chat.ts";
import type { MrDescription } from "../../core/mr/types.ts";
import {
  checkRun,
  checksOf,
  formatMrReport,
  hasReasonLine,
  NO_EVIDENCE,
  runChecksOf,
  titleFormatOf,
} from "./mr-check.ts";
import { mrCase, passingRun } from "./mr-fixtures.ts";

const names = (
  c: ReturnType<typeof mrCase>,
  edit?: (mr: MrDescription) => void,
  md?: (m: string) => string,
) => {
  const run = passingRun(edit);
  return checkRun(c, run.json, md ? md(run.md) : run.md);
};
const checksFailed = (f: { check: string }[]) => [...new Set(f.map((x) => x.check))];

test("a description that follows the case passes every check", () => {
  assert.deepEqual(names(mrCase()), []);
});

test("an invalid description fails every check, naming why under valid", () => {
  const f = checkRun(mrCase(), { nope: true }, "x");
  assert.deepEqual(checksFailed(f), [...checksOf(mrCase())]);
  assert.match(f[0]?.problem ?? "", /./);
  assert.deepEqual(checksFailed(checkRun(mrCase(), undefined, "x")), [...checksOf(mrCase())]);
  const missing = checkRun(mrCase(), passingRun().json, null);
  assert.equal(missing[0]?.problem, "the Markdown file is missing");
});

test("sections", () => {
  assert.deepEqual(
    checksFailed(names(mrCase(), undefined, (m) => m.replace("## Reviewer guide", "## Guide"))),
    ["sections"],
  );
  assert.deepEqual(
    checksFailed(
      names(mrCase(), undefined, (m) =>
        m
          .replace("## Summary", "## Why")
          .replace("## Approach", "## Summary")
          .replace("## Why", "## Approach"),
      ),
    ),
    ["sections"],
  );
  // a stray Ticket heading in the full form
  assert.deepEqual(
    checksFailed(
      names(mrCase(), undefined, (m) =>
        m.replace("## Approach", "## Ticket\n\nABC-123\n\n## Approach"),
      ),
    ),
    ["sections"],
  );
  // the short form: three headings pass, an Approach heading fails
  const short = (mr: MrDescription) => {
    mr.form = "short";
  };
  assert.deepEqual(names(mrCase(), short), []);
  assert.deepEqual(
    checksFailed(
      names(mrCase(), short, (m) =>
        m.replace("## How it was tested", "## Approach\n\nx\n\n## How it was tested"),
      ),
    ),
    ["sections"],
  );
  // Changes and Known issues are optional: absent passes, present passes with the heading
  assert.deepEqual(
    names(mrCase(), (mr) => {
      delete mr.changes;
    }),
    [],
  );
  assert.deepEqual(
    names(mrCase(), (mr) => {
      mr.knownIssues = ["Retries are not covered."];
    }),
    [],
  );
  assert.deepEqual(
    checksFailed(
      names(
        mrCase(),
        (mr) => {
          mr.knownIssues = ["Retries are not covered."];
        },
        (m) => m.replace("## Known issues", "## Issues"),
      ),
    ),
    ["sections"],
  );
  assert.deepEqual(
    checksFailed(names(mrCase(), undefined, (m) => m.replace("## Approach", "## Design"))),
    ["sections"],
  );
  // a Screenshots heading without screenshots, and screenshots without the heading
  const extra = names(mrCase(), undefined, (m) => `${m}\n## Screenshots\n\n- [ ] x\n`);
  assert.deepEqual(checksFailed(extra), ["sections"]);
  const c = mrCase();
  c.expect.screenshots = true;
  const shots = names(c, (mr) => {
    mr.screenshots = ["Login page"];
  });
  assert.deepEqual(shots, []);
});

test("placeholder", () => {
  const field = names(mrCase(), (mr) => {
    mr.risk.rollback = "N/A";
  });
  assert.deepEqual(checksFailed(field), ["placeholder"]);
  assert.match(field[0]?.problem ?? "", /risk\.rollback/);
  const line = names(mrCase(), undefined, (m) => `${m}\nN/A\n`);
  assert.ok(line.some((f) => f.check === "placeholder" && /line/.test(f.problem)));
});

test("title", () => {
  assert.deepEqual(
    checksFailed(
      names(mrCase(), (mr) => {
        mr.title.type = "fix";
        mr.title.text = "ABC-123 fix: Add login form";
      }),
    ),
    ["title"],
  );
  const noKey = mrCase({ expect: { ...mrCase().expect, ticket: null } });
  assert.ok(checksFailed(names(noKey)).includes("title"));
  const custom = mrCase({ config: 'mr:\n  titleFormat: "[{key}] {type}: {summary}"\n' });
  assert.equal(titleFormatOf(custom), "[{key}] {type}: {summary}");
  assert.ok(checksFailed(names(custom)).includes("title"));
  assert.deepEqual(
    checksFailed(
      names(custom, (mr) => {
        mr.title.text = "[ABC-123] feat: Add login form";
      }),
    ),
    [],
  );
});

test("ticket", () => {
  for (const edit of [
    (mr: MrDescription) => {
      if (mr.ticket) mr.ticket.key = "ABC-999";
    },
    (mr: MrDescription) => {
      if (mr.ticket) mr.ticket.from = "commit";
    },
    (mr: MrDescription) => {
      if (mr.ticket) mr.ticket.others = ["ABC-2"];
    },
    (mr: MrDescription) => {
      mr.ticket = null;
    },
  ]) {
    assert.deepEqual(checksFailed(names(mrCase(), edit)), ["ticket"]);
  }
  const none = mrCase({ expect: { ...mrCase().expect, ticket: null } });
  const f = names(none, (mr) => {
    mr.title.text = "feat: Add login form";
  });
  assert.deepEqual(
    f.map((x) => x.check),
    ["ticket"],
  );
});

test("evidence", () => {
  assert.deepEqual(
    checksFailed(
      names(mrCase(), (mr) => {
        mr.testing.evidence.shift();
      }),
    ),
    ["evidence"],
  );
  assert.deepEqual(
    checksFailed(
      names(mrCase(), (mr) => {
        mr.testing.evidence.push({ kind: "test-file", file: "src/app.ts", note: "x" });
      }),
    ),
    ["evidence"],
  );
  assert.deepEqual(
    checksFailed(
      names(mrCase(), (mr) => {
        mr.testing.evidence.push({
          kind: "commit",
          sha: "c".repeat(40),
          subject: "ABC-123 add login",
          note: "x",
        });
      }),
    ),
    ["evidence"],
  );
  const none = mrCase({ expect: { ...mrCase().expect, tests: [], testCommits: [] } });
  const given = names(none);
  assert.ok(given.some((f) => f.problem === "evidence given; none expected"));
  const empty = names(none, (mr) => {
    mr.testing.evidence = [];
  });
  assert.deepEqual(empty, []);
  const noSentence = names(
    none,
    (mr) => {
      mr.testing.evidence = [];
    },
    (m) => m.replace(NO_EVIDENCE, "Tested."),
  );
  assert.deepEqual(checksFailed(noSentence), ["evidence"]);
});

test("deployment, screenshots and risk", () => {
  const needs = mrCase({
    expect: { ...mrCase().expect, deployment: true, screenshots: true, risk: "high" },
  });
  assert.deepEqual(checksFailed(names(needs)).sort(), ["deployment", "risk", "screenshots"]);
  assert.ok(
    checksFailed(
      names(mrCase(), (mr) => {
        mr.deployment = "Run the migration.";
      }),
    ).includes("deployment"),
  );
  assert.ok(
    checksFailed(
      names(mrCase(), (mr) => {
        mr.screenshots = ["A page"];
      }),
    ).includes("screenshots"),
  );
  const open = mrCase({
    expect: { ...mrCase().expect, deployment: undefined, screenshots: undefined },
  });
  assert.deepEqual(
    names(open, (mr) => {
      mr.deployment = "Run the migration.";
    }),
    [],
  );
});

test("review", () => {
  const c = mrCase({ review: { createdAt: "2026-01-02T09:00:00Z" } });
  assert.deepEqual(checksOf(c).at(-1), "review");
  assert.equal(checksOf(mrCase()).includes("review"), false);
  const ref = {
    file: ".tars/reviews/x.json",
    level: "standard" as const,
    createdAt: "2026-01-02T09:00:00Z",
    open: { blocker: 0, major: 1 },
  };
  const used = (mr: MrDescription) => {
    mr.review = ref;
  };
  assert.deepEqual(names(c, used), []);
  assert.deepEqual(checksFailed(names(c, () => {})), ["review"]);
  const other = names(c, (mr) => {
    mr.review = { ...ref, createdAt: "2026-01-01T09:00:00Z" };
  });
  assert.match(other[0]?.problem ?? "", /not the case's review/);
  assert.deepEqual(
    checksFailed(
      names(c, (mr) => {
        used(mr);
        mr.reviewerGuide.focus = [];
      }),
    ),
    ["review"],
  );
  for (const text of ["TARS found it", "F3 is open", "baseline/correctness#swallowed-error"]) {
    const f = names(c, (mr) => {
      used(mr);
      mr.reviewerGuide.focus = [text];
    });
    assert.deepEqual(checksFailed(f), ["review"], text);
  }
});

test("the report counts each check and lists the failures", () => {
  const c = mrCase();
  const good = checkRun(c, passingRun().json, passingRun().md);
  const bad = names(c, (mr) => {
    mr.risk.rollback = "n/a";
  });
  const report = formatMrReport("out", [
    {
      repo: "r",
      case: "c",
      checks: checksOf(c),
      runs: [
        { file: "run-1.json", failed: good, checks: checksOf(c), after: null, reason: null },
        { file: "run-2.json", failed: bad, checks: checksOf(c), after: null, reason: null },
      ],
    },
  ]);
  assert.match(report, /^eval-mr-check: out \(1 cases, 2 runs\)/);
  assert.match(report, /placeholder\s+1\/2/);
  assert.match(report, /all checks\s+1\/2/);
  assert.match(report, /r\/c \(2 runs\)\n {2}run-2\.json {2}placeholder\s+risk\.rollback: "n\/a"/);
  assert.doesNotMatch(report, /review/);
});

test("answer: applies only with an answer file", () => {
  const c = mrCase();
  const run = passingRun();
  const block = renderMrChat(run.json, ".tars/mr/a.md");
  const check = (answer: string | null, json: unknown = run.json) =>
    checkRun(c, json, run.md, answer).map((f) => f.problem);
  assert.deepEqual(check(null), []);
  assert.deepEqual(check(block), []);
  assert.deepEqual(check(`${block}\nOne line.`), []);
  assert.deepEqual(check(`${block}\na\nb`), ["2 lines after the block; at most 1"]);
  assert.deepEqual(check(`${block}\n${"x".repeat(250)}`), [
    "the line after the block is 250 characters; at most 200",
  ]);
  assert.deepEqual(check("Something else"), ["no chat block in the answer"]);
  assert.equal(check(block, { nope: true }).at(-1), "not a valid description");
  const blocker = passingRun((mr) => {
    mr.review = {
      file: ".tars/reviews/x.json",
      level: "standard",
      createdAt: "2026-01-02T09:00:00Z",
      open: { blocker: 1, major: 0 },
    };
  });
  const text = renderMrChat(blocker.json, ".tars/mr/a.md");
  const c2 = mrCase({ review: { createdAt: "2026-01-02T09:00:00Z" } });
  const f = checkRun(c2, blocker.json, blocker.md, `${text}\nOne line.`);
  assert.ok(f.some((x) => x.problem === "a line after the block; none when a blocker is open"));
});

test("answer: the reason line is not counted, a blocker open or not", () => {
  const reason =
    "The reason for this change is not in the commits, the branch or your note. To add it: /tars-mr-describe <the reason>.";
  const run = passingRun();
  const block = renderMrChat(run.json, ".tars/mr/a.md");
  const check = (answer: string) =>
    checkRun(mrCase(), run.json, run.md, answer).map((f) => f.problem);
  assert.deepEqual(check(`${block}\n${reason}`), []);
  assert.deepEqual(check(`${block}\n${reason}\nOne line.`), []);
  assert.deepEqual(check(`${block}\n${reason}\na\nb`), ["2 lines after the block; at most 1"]);
  const blocker = passingRun((mr) => {
    mr.review = {
      file: ".tars/reviews/x.json",
      level: "standard",
      createdAt: "2026-01-02T09:00:00Z",
      open: { blocker: 1, major: 0 },
    };
  });
  const text = renderMrChat(blocker.json, ".tars/mr/a.md");
  const c2 = mrCase({ review: { createdAt: "2026-01-02T09:00:00Z" } });
  assert.deepEqual(
    checkRun(c2, blocker.json, blocker.md, `${text}\n${reason}`).filter(
      (x) => x.check === "answer",
    ),
    [],
  );
});

test("answer: the report counts runs with text after the block", () => {
  const c = mrCase();
  const run = (file: string, after: number | null) => ({
    file,
    failed: [],
    checks: checksOf(c),
    after,
    reason: null,
  });
  const none = formatMrReport("out", [
    { repo: "r", case: "c", checks: checksOf(c), runs: [run("run-1.json", null)] },
  ]);
  assert.doesNotMatch(none, /text after/);
  const some = formatMrReport("out", [
    {
      repo: "r",
      case: "c",
      checks: checksOf(c),
      runs: [
        run("run-1.json", 0),
        run("run-2.json", 1),
        run("run-3.json", 4),
        run("run-4.json", null),
      ],
    },
  ]);
  assert.match(some, /text after the block {3}2\/3 runs \(more than one line: 1\)/);
});

const withExpect = (over: object) => mrCase({ expect: { ...mrCase().expect, ...over } });

test("form: only when the case expects one", () => {
  assert.ok(!checksOf(mrCase()).includes("form"));
  assert.deepEqual(names(withExpect({ form: "full" })), []);
  assert.deepEqual(names(withExpect({ form: "short" })), [
    { check: "form", problem: "full; expected short" },
  ]);
  const short = (mr: MrDescription) => {
    mr.form = "short";
  };
  assert.deepEqual(names(withExpect({ form: "short" }), short), []);
});

test("diagrams: each place present, absent or not judged, in order", () => {
  assert.ok(!checksOf(mrCase()).includes("diagrams"));
  const drawn = (mr: MrDescription) => {
    mr.diagrams = { approach: sequence() };
  };
  assert.deepEqual(names(withExpect({ diagrams: { approach: true } }), drawn), []);
  assert.deepEqual(names(withExpect({ diagrams: { approach: false } }), drawn), [
    { check: "diagrams", problem: "approach present; the change needs none" },
  ]);
  assert.deepEqual(names(withExpect({ diagrams: { approach: true, deployment: true } })), [
    { check: "diagrams", problem: "approach missing" },
    { check: "diagrams", problem: "deployment missing" },
  ]);
  // a place left out is not judged
  assert.deepEqual(names(withExpect({ diagrams: { before: false } }), drawn), []);
  const migration = (mr: MrDescription) => {
    mr.deployment = "Run it.";
    mr.diagrams = { deployment: er() };
  };
  assert.deepEqual(
    names(withExpect({ deployment: true, diagrams: { deployment: true } }), migration),
    [],
  );
});

test("form and diagrams fail with every check on an invalid run", () => {
  const c = withExpect({ form: "full", diagrams: { approach: false } });
  const f = checkRun(c, { nope: true }, "x");
  assert.ok(f.some((x) => x.check === "form" && x.problem === "not a valid description"));
  assert.ok(f.some((x) => x.check === "diagrams" && x.problem === "not a valid description"));
});

test("the reason line: found in the answer, counted in the report", () => {
  const reason =
    "The reason for this change is not in the commits, the branch or your note. To add it: /tars-mr-describe <the reason>.";
  assert.equal(hasReasonLine(`block\n  ${reason}`), true);
  assert.equal(hasReasonLine("block\nOne line."), false);
  const c = mrCase();
  const run = (file: string, reason: boolean | null) => ({
    file,
    failed: [],
    checks: checksOf(c),
    after: reason === null ? null : 0,
    reason,
  });
  const report = (...runs: ReturnType<typeof run>[]) =>
    formatMrReport("out", [{ repo: "r", case: "c", checks: checksOf(c), runs }]);
  assert.match(
    report(run("run-1.json", true), run("run-2.json", false), run("run-3.json", null)),
    /\n {2}reason line {3}1\/2 runs\n/,
  );
  assert.doesNotMatch(report(run("run-1.json", null)), /reason line/);
});

const RECORD = {
  schemaVersion: "1.0",
  tool: { name: "tars" as const, version: "0.2.0" },
  key: "ABC-123",
  url: null,
  fetchedAt: "2026-12-18T10:30:00Z",
  summary: "Let people sign in",
  issueType: "Story",
  status: "To Do",
  labels: [],
  description: "People cannot sign in.",
  truncated: false,
};
const ticketCase = (reason: "ticket" | "task-only") =>
  mrCase({ ticket: RECORD, expect: { ...mrCase().expect, reason } });
const titled = (summary: string | null) => (mr: MrDescription) => {
  if (mr.ticket) mr.ticket.summary = summary;
};
const REASON_LINE =
  "The reason for this change is not in the commits, the branch or your note. To add it: /tars-mr-describe <the reason>.";

test("ticketTitle: only for a case with a ticket record; the saved title must be the record's", () => {
  assert.ok(!checksOf(mrCase()).includes("ticketTitle"));
  assert.ok(checksOf(ticketCase("ticket")).includes("ticketTitle"));
  const run = (edit: (mr: MrDescription) => void) => {
    const r = passingRun(edit);
    return checkRun(ticketCase("ticket"), r.json, r.md).filter((f) => f.check === "ticketTitle");
  };
  assert.deepEqual(run(titled("Let people sign in")), []);
  assert.deepEqual(
    run(titled(null)).map((f) => f.problem),
    ['the saved ticket title is null; expected "Let people sign in"'],
  );
  assert.match(run(titled("Another"))[0]?.problem ?? "", /"Another"; expected/);
  // a case with no record does not judge the title
  const r = passingRun(titled("Anything"));
  assert.deepEqual(checkRun(mrCase(), r.json, r.md), []);
});

test("reason: the line is there exactly when the ticket only names a task; not without an answer", () => {
  const run = passingRun(titled("Let people sign in"));
  const block = renderMrChat(run.json, ".tars/mr/a.md");
  const reason = (c: ReturnType<typeof ticketCase>, answer: string | null) =>
    checkRun(c, run.json, run.md, answer).filter((f) => f.check === "reason");
  assert.deepEqual(reason(ticketCase("ticket"), block), []);
  assert.deepEqual(reason(ticketCase("task-only"), `${block}\n${REASON_LINE}`), []);
  assert.deepEqual(
    reason(ticketCase("ticket"), `${block}\n${REASON_LINE}`).map((f) => f.problem),
    ["the reason line is there; the ticket says why"],
  );
  assert.deepEqual(
    reason(ticketCase("task-only"), block).map((f) => f.problem),
    ["no reason line; the ticket only names a task"],
  );
  assert.deepEqual(reason(ticketCase("task-only"), null), []);
  assert.deepEqual(runChecksOf(ticketCase("ticket"), false).includes("reason"), false);
  assert.deepEqual(runChecksOf(ticketCase("ticket"), true).slice(-2), ["answer", "reason"]);
  assert.deepEqual(runChecksOf(mrCase(), true).slice(-1), ["answer"]);
});

test("ticketTitle and reason fail with every check on an invalid run", () => {
  const f = checkRun(ticketCase("ticket"), { nope: true }, "x", "block");
  assert.ok(f.some((x) => x.check === "ticketTitle" && x.problem === "not a valid description"));
  assert.ok(f.some((x) => x.check === "reason" && x.problem === "not a valid description"));
});
