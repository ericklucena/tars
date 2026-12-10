import assert from "node:assert/strict";
import { test } from "node:test";
import { GENERAL_REF, parseRuleFile, parseRuleRef } from "./rules.ts";

const VALID = [
  "# Security",
  "",
  "What the file covers.",
  "",
  "## injection: Input never builds a query",
  "",
  "- **Severity:** blocker",
  "- **Look for:** input concatenated into SQL,",
  "  a shell command or a path.",
  "- **Not a finding:** bound parameters.",
  "",
  "## secrets: No secrets in code",
  "- **Severity:** major",
  "- **Look for:** tokens.",
  "",
].join("\n");

function problems(text: string): string[] {
  return parseRuleFile(text).problems.map((p) => `${p.line}: ${p.message}`);
}

const rule = (extra = "") => `# T\n\n## a-b: Statement\n\n${extra}`;
const GOOD = "- **Severity:** minor\n- **Look for:** x\n";

test("a valid file parses with line numbers and wrapped items", () => {
  const { file, problems } = parseRuleFile(VALID);
  assert.deepEqual(problems, []);
  assert.deepEqual(file, {
    title: "Security",
    rules: [
      {
        id: "injection",
        statement: "Input never builds a query",
        severity: "blocker",
        lookFor: "input concatenated into SQL, a shell command or a path.",
        notAFinding: "bound parameters.",
        line: 5,
      },
      {
        id: "secrets",
        statement: "No secrets in code",
        severity: "major",
        lookFor: "tokens.",
        line: 12,
      },
    ],
  });
});

test("no intro paragraph and no optional item are fine", () => {
  assert.deepEqual(problems(rule(GOOD)), []);
});

test("CRLF parses the same as LF", () => {
  assert.deepEqual(parseRuleFile(VALID.replace(/\n/g, "\r\n")), parseRuleFile(VALID));
});

test("title and rule count", () => {
  assert.deepEqual(problems(""), [
    '1: rule file must start with "# <title>"',
    "1: rule file has no rules",
  ]);
  assert.deepEqual(
    problems("Title\n\n## a: b\n" + GOOD)[0],
    '1: rule file must start with "# <title>"',
  );
  assert.deepEqual(problems("# Only a title\n"), ["1: rule file has no rules"]);
  assert.equal(parseRuleFile("# Only a title\n").file, undefined);
});

test("heading problems", () => {
  for (const heading of [
    "## no colon",
    "## Injection: x",
    "## sql_injection: x",
    "## a:",
    "## a: ",
  ]) {
    assert.deepEqual(problems(`# T\n\n${heading}\n${GOOD}`), [
      '3: rule heading must be "## <id>: <statement>"',
    ]);
  }
});

test("a repeated id names the first line", () => {
  const text = `# T\n\n## a: x\n${GOOD}\n## a: y\n${GOOD}`;
  assert.deepEqual(problems(text), ["7: rule id already used at line 3: a"]);
});

test("missing fields and bad severity", () => {
  assert.deepEqual(problems("# T\n\n## a: x\n- **Look for:** y\n"), [
    "3: rule a: missing Severity",
  ]);
  assert.deepEqual(problems("# T\n\n## a: x\n- **Severity:** minor\n"), [
    "3: rule a: missing Look for",
  ]);
  assert.deepEqual(problems("# T\n\n## a: x\n"), [
    "3: rule a: missing Severity",
    "3: rule a: missing Look for",
  ]);
  assert.deepEqual(problems("# T\n\n## a: x\n- **Severity:** critical\n- **Look for:** y\n"), [
    "4: rule a: severity must be blocker, major, minor or nit (got critical)",
  ]);
});

test("unexpected lines inside a rule", () => {
  const head = "# T\n\n## a: x\n";
  assert.deepEqual(problems(`${head}- **Look for:** y\n- **Severity:** minor\n`), [
    "3: rule a: missing Severity",
    "5: rule a: unexpected line",
  ]);
  assert.deepEqual(problems(`${head}${GOOD}- **Severity:** minor\n`), [
    "6: rule a: unexpected line",
  ]);
  assert.deepEqual(problems(`${head}${GOOD}- **Why:** z\n`), ["6: rule a: unexpected line"]);
  assert.deepEqual(problems(`${head}${GOOD}\nFree text.\n`), ["7: rule a: unexpected line"]);
  assert.deepEqual(problems(`${head}${GOOD}\n  indented after a blank\n`), [
    "7: rule a: unexpected line",
  ]);
  assert.deepEqual(problems(`${head}${GOOD}### Deeper\n`), ["6: rule a: unexpected line"]);
});

test("more than one paragraph before the first rule", () => {
  assert.deepEqual(problems(`# T\n\nOne.\nstill one.\n\nTwo.\n\n## a: x\n${GOOD}`), [
    "6: unexpected text before the first rule",
  ]);
});

test("a heading inside the intro paragraph", () => {
  assert.deepEqual(problems(`# T\n\nOne.\n### Not a rule\n\n## a: x\n${GOOD}`), [
    "4: unexpected text before the first rule",
  ]);
});

test("several problems are all reported, sorted by line", () => {
  const text = "# T\n\nOne.\n\nTwo.\n\n## bad\n\n## a: x\n- **Severity:** big\n- **Why:** z\n";
  assert.deepEqual(
    problems(text),
    [
      "5: unexpected text before the first rule",
      '7: rule heading must be "## <id>: <statement>"',
      "10: rule a: severity must be blocker, major, minor or nit (got big)",
      "9: rule a: missing Look for",
      "11: rule a: unexpected line",
    ].sort((a, b) => Number.parseInt(a) - Number.parseInt(b)),
  );
});

test("rule references", () => {
  assert.deepEqual(parseRuleRef("baseline/security#injection"), {
    folder: "baseline",
    area: "security",
    id: "injection",
  });
  assert.deepEqual(parseRuleRef("react-vite/hooks#effect-deps"), {
    folder: "react-vite",
    area: "hooks",
    id: "effect-deps",
  });
  assert.equal(GENERAL_REF, "baseline/general");
  assert.deepEqual(parseRuleRef(GENERAL_REF), { folder: "baseline", area: "general" });
  for (const bad of ["baseline/security", "Baseline/x#y", "a/b/c#d", "a#b", "a/b#", ""]) {
    assert.equal(parseRuleRef(bad), undefined, bad);
  }
});
