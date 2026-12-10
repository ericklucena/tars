import { BASELINE } from "./resolve.ts";

export const SEVERITIES = ["blocker", "major", "minor", "nit"] as const;
export type Severity = (typeof SEVERITIES)[number];

/** The one rule reference without `#<id>`: a finding that no rule backs. */
export const GENERAL_REF = `${BASELINE}/general`;

export interface Rule {
  id: string;
  statement: string;
  severity: Severity;
  lookFor: string;
  notAFinding?: string;
  /** Line of the rule's heading. */
  line: number;
}

export interface RuleFile {
  title: string;
  rules: Rule[];
}

export interface RuleProblem {
  line: number;
  message: string;
}

const WORDS = "[a-z0-9]+(?:-[a-z0-9]+)*";
const HEADING = new RegExp(`^## (${WORDS}): (\\S.*)$`);
const ITEM = /^- \*\*(Severity|Look for|Not a finding):\*\*(.*)$/;
const REF = new RegExp(`^(${WORDS})/(${WORDS})(?:#(${WORDS}))?$`);
const FIELDS = ["Severity", "Look for", "Not a finding"] as const;

/** Splits a rule reference (`<folder>/<area>#<id>`); undefined when it breaks the grammar. */
export function parseRuleRef(
  ref: string,
): { folder: string; area: string; id?: string } | undefined {
  const m = REF.exec(ref);
  if (!m) return undefined;
  const [, folder, area, id] = m as unknown as [string, string, string, string | undefined];
  if (id === undefined) return ref === GENERAL_REF ? { folder, area } : undefined;
  return { folder, area, id };
}

interface Draft {
  id: string;
  statement: string;
  line: number;
  values: (string | undefined)[];
  lines: number[];
  last: number;
  open: boolean;
}

function finish(d: Draft, problems: RuleProblem[]): Rule | undefined {
  const [severity, lookFor, notAFinding] = d.values.map((v) => v?.trim());
  if (severity === undefined || severity === "") {
    problems.push({ line: d.line, message: `rule ${d.id}: missing Severity` });
  } else if (!(SEVERITIES as readonly string[]).includes(severity)) {
    problems.push({
      line: d.lines[0] ?? d.line,
      message: `rule ${d.id}: severity must be blocker, major, minor or nit (got ${severity})`,
    });
  }
  if (lookFor === undefined || lookFor === "") {
    problems.push({ line: d.line, message: `rule ${d.id}: missing Look for` });
  }
  if (!severity || !lookFor || !(SEVERITIES as readonly string[]).includes(severity)) {
    return undefined;
  }
  const rule: Rule = {
    id: d.id,
    statement: d.statement,
    severity: severity as Severity,
    lookFor,
    line: d.line,
  };
  if (notAFinding) rule.notAFinding = notAFinding;
  return rule;
}

/** Parses a rule file. `file` is set only when there are no problems. */
export function parseRuleFile(text: string): { file?: RuleFile; problems: RuleProblem[] } {
  const lines = text.split(/\r?\n/);
  const problems: RuleProblem[] = [];
  const rules: Rule[] = [];
  const ids = new Map<string, number>();
  const title = /^# (\S.*)$/.exec(lines[0] ?? "")?.[1]?.trim();
  if (title === undefined) {
    problems.push({ line: 1, message: 'rule file must start with "# <title>"' });
  }

  let headings = 0;
  let paragraphs = 0;
  let previousBlank = true;
  let draft: Draft | undefined;
  let skipping = false;
  const close = (): void => {
    if (draft) {
      const rule = finish(draft, problems);
      if (rule) rules.push(rule);
    }
    draft = undefined;
  };

  for (let i = title === undefined ? 0 : 1; i < lines.length; i++) {
    const line = lines[i] as string;
    const no = i + 1;
    const blank = line.trim() === "";
    if (line.startsWith("## ")) {
      close();
      headings++;
      skipping = false;
      const m = HEADING.exec(line.trimEnd());
      if (!m) {
        problems.push({ line: no, message: 'rule heading must be "## <id>: <statement>"' });
        skipping = true;
      } else {
        const id = m[1] as string;
        const first = ids.get(id);
        if (first !== undefined) {
          problems.push({ line: no, message: `rule id already used at line ${first}: ${id}` });
        } else ids.set(id, no);
        draft = {
          id,
          statement: (m[2] as string).trim(),
          line: no,
          values: [],
          lines: [],
          last: -1,
          open: false,
        };
      }
      previousBlank = false;
      continue;
    }
    if (skipping) continue;
    if (!draft) {
      if (!blank && previousBlank) paragraphs++;
      if (!blank && (line.startsWith("#") || (previousBlank && paragraphs > 1))) {
        problems.push({ line: no, message: "unexpected text before the first rule" });
      }
      previousBlank = blank;
      continue;
    }
    previousBlank = blank;
    if (blank) {
      draft.open = false;
      continue;
    }
    const item = ITEM.exec(line);
    if (item) {
      const index = FIELDS.indexOf(item[1] as (typeof FIELDS)[number]);
      if (index <= draft.last) {
        problems.push({ line: no, message: `rule ${draft.id}: unexpected line` });
        draft.open = false;
      } else {
        draft.last = index;
        draft.values[index] = (item[2] as string).trim();
        draft.lines[index] = no;
        draft.open = true;
      }
    } else if (draft.open && line.startsWith("  ") && draft.values[draft.last] !== undefined) {
      draft.values[draft.last] = `${draft.values[draft.last]} ${line.trim()}`.trim();
    } else {
      problems.push({ line: no, message: `rule ${draft.id}: unexpected line` });
      draft.open = false;
    }
  }
  close();

  if (headings === 0) problems.push({ line: 1, message: "rule file has no rules" });
  problems.sort((a, b) => a.line - b.line);
  if (problems.length > 0 || title === undefined) return { problems };
  return { file: { title, rules }, problems };
}
