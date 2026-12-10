import assert from "node:assert/strict";
import { test } from "node:test";
import { checkMarketplace } from "./extension.ts";
import type { DocsFs } from "./rules.ts";

const MARKETPLACE = JSON.stringify(
  {
    name: "tars",
    owner: { name: "Someone" },
    plugins: [{ name: "tars", source: "./extensions/tars" }],
  },
  null,
  2,
);
const PLUGIN = JSON.stringify({
  name: "tars",
  version: "1.2.3",
  description: "d",
  author: { name: "Someone" },
});
const COMMAND =
  "---\ndescription: d\nallowPromptArgument: true\n---\n\nUse the `tars-status` skill.\n";
const SKILL =
  "---\nname: tars-status\ndescription: d\n---\n\nRun `node ../../scripts/version.mjs`.\n";

function valid(): Record<string, string> {
  return {
    ".claude-plugin/marketplace.json": MARKETPLACE,
    "extensions/tars/.claude-plugin/plugin.json": PLUGIN,
    "extensions/tars/commands/tars.md": COMMAND,
    "extensions/tars/skills/tars-status/SKILL.md": SKILL,
    "extensions/tars/scripts/version.mjs": "",
  };
}

function memoryFs(files: Record<string, string>, folders: string[] = []): DocsFs {
  const all = new Set<string>(folders);
  for (const file of Object.keys(files)) {
    const parts = file.split("/");
    for (let i = 1; i <= parts.length; i++) all.add(parts.slice(0, i).join("/"));
  }
  return {
    exists: (path) => all.has(path),
    read: (path) => files[path],
    list: (path) => [
      ...new Set(
        [...all]
          .filter((p) => p.startsWith(`${path}/`))
          .map((p) => p.slice(path.length + 1).split("/")[0] as string),
      ),
    ],
  };
}

function run(files: Record<string, string>, folders: string[] = []): string[] {
  const { problems } = checkMarketplace(memoryFs(files, folders), "1.2.3");
  return problems.map((p) => `${p.file}:${p.line}: ${p.message}`);
}

function withChange(change: Record<string, string | undefined>): string[] {
  const files: Record<string, string> = { ...valid() };
  for (const [k, v] of Object.entries(change)) {
    if (v === undefined) delete files[k];
    else files[k] = v;
  }
  return run(files);
}

test("a valid tree has no problems and counts the files read", () => {
  assert.deepEqual(run(valid()), []);
  assert.equal(checkMarketplace(memoryFs(valid()), "1.2.3").files, 4);
});

test("marketplace missing, invalid, and missing keys", () => {
  const key = ".claude-plugin/marketplace.json";
  assert.deepEqual(withChange({ [key]: undefined }), [`${key}:1: missing`]);
  assert.match(
    withChange({ [key]: "{" })[0] ?? "",
    /^\.claude-plugin\/marketplace\.json:1: invalid JSON: /,
  );
  assert.deepEqual(withChange({ [key]: "[]" }), [`${key}:1: invalid JSON: not an object`]);
  assert.deepEqual(withChange({ [key]: "{}" }), [
    `${key}:1: missing key: name`,
    `${key}:1: missing key: owner.name`,
    `${key}:1: missing key: plugins`,
  ]);
});

test("plugin entries need name and source", () => {
  const key = ".claude-plugin/marketplace.json";
  const bad = JSON.stringify({ name: "tars", owner: { name: "x" }, plugins: [{}, "x"] });
  assert.deepEqual(withChange({ [key]: bad }), [
    `${key}:1: plugins[0]: missing key: name`,
    `${key}:1: plugins[0]: missing key: source`,
    `${key}:1: plugins[1]: missing key: name`,
    `${key}:1: plugins[1]: missing key: source`,
  ]);
});

test("source must stay inside the repository and exist", () => {
  const key = ".claude-plugin/marketplace.json";
  const entry = (source: string) =>
    JSON.stringify({ name: "tars", owner: { name: "x" }, plugins: [{ name: "tars", source }] });
  for (const source of ["extensions/tars", "../x", "./../x", "./a/../b"]) {
    assert.match(
      withChange({ [key]: entry(source) })[0] ?? "",
      /source must start with \.\/ and stay inside/,
    );
  }
  assert.match(
    withChange({ [key]: entry("./nowhere") })[0] ?? "",
    /plugin folder not found: \.\/nowhere/,
  );
  assert.match(withChange({ [key]: entry("./") })[0] ?? "", /plugin folder not found/);
});

test("plugin manifest: missing, invalid, keys, name and version", () => {
  const key = "extensions/tars/.claude-plugin/plugin.json";
  assert.deepEqual(withChange({ [key]: undefined }), [`${key}:1: missing`]);
  assert.match(withChange({ [key]: "nope" })[0] ?? "", /invalid JSON/);
  assert.deepEqual(withChange({ [key]: "{}" }), [
    `${key}:1: missing key: name`,
    `${key}:1: missing key: version`,
    `${key}:1: missing key: description`,
    `${key}:1: missing key: author.name`,
  ]);
  const other = JSON.stringify({
    name: "x",
    version: "9.9.9",
    description: "d",
    author: { name: "a" },
  });
  assert.deepEqual(withChange({ [key]: other }), [
    `${key}:1: name differs from marketplace entry: x vs tars`,
    `${key}:1: version differs from package.json: 9.9.9 vs 1.2.3`,
  ]);
});

test("Junie manifests and bin/ are not allowed", () => {
  const files = {
    ...valid(),
    "extension.json": "{}",
    ".junie-extension/marketplace.json": "{}",
    "extensions/tars/extension.json": "{}",
    "extensions/tars/bin/tool": "",
  };
  const problems = run(files);
  assert.ok(problems.some((p) => p.startsWith("extension.json:1: must not exist")));
  assert.ok(problems.some((p) => p.startsWith(".junie-extension:1: must not exist")));
  assert.ok(problems.some((p) => p.startsWith("extensions/tars/extension.json:1: must not exist")));
  assert.ok(problems.includes("extensions/tars/bin:1: bin/ not allowed"));
});

test("front matter problems are reported on the component", () => {
  const cmd = "extensions/tars/commands/tars.md";
  assert.match(
    withChange({ [cmd]: "no front matter" })[0] ?? "",
    /^extensions\/tars\/commands\/tars\.md:1: front matter missing/,
  );
  assert.match(
    withChange({ [cmd]: "---\ndescription: d\nallowPromptArgument: true\nx:\n y\n---\n" })[0] ?? "",
    /:5: front matter: cannot read line/,
  );
});

test("command keys", () => {
  const cmd = "extensions/tars/commands/tars.md";
  assert.deepEqual(
    withChange({ [cmd]: "---\nallowPromptArgument: true\n---\nUse `tars-status`.\n" }),
    [`${cmd}:1: missing key: description`],
  );
  assert.deepEqual(withChange({ [cmd]: "---\ndescription: d\n---\nUse `tars-status`.\n" }), [
    `${cmd}:1: missing key: allowPromptArgument`,
  ]);
  assert.deepEqual(
    withChange({
      [cmd]: "---\ndescription: d\nallowPromptArgument: false\n---\nUse `tars-status`.\n",
    }),
    [`${cmd}:3: allowPromptArgument must be true`],
  );
});

test("command placeholders", () => {
  const cmd = "extensions/tars/commands/tars.md";
  const head = "---\ndescription: d\nallowPromptArgument: true\n---\n";
  assert.deepEqual(withChange({ [cmd]: `${head}Use tars-status with $ARGUMENTS\n` }), [
    `${cmd}:5: command placeholder not allowed: $ARGUMENTS`,
  ]);
  assert.deepEqual(withChange({ [cmd]: `${head}Use tars-status for $file and \${name}\n` }), [
    `${cmd}:5: command placeholder not allowed: $file`,
    `${cmd}:5: command placeholder not allowed: \${name}`,
  ]);
  assert.deepEqual(withChange({ [cmd]: `${head}Use tars-status. Costs $5.\n` }), []);
});

test("CLAUDE variables are not allowed in any body", () => {
  const skill = "extensions/tars/skills/tars-status/SKILL.md";
  const cmd = "extensions/tars/commands/tars.md";
  assert.deepEqual(withChange({ [skill]: `${SKILL}node \${CLAUDE_SKILL_DIR}/x\n` }), [
    `${skill}:7: CLAUDE variable not allowed: \${CLAUDE_SKILL_DIR}`,
  ]);
  assert.deepEqual(withChange({ [cmd]: `${COMMAND}\${CLAUDE_PLUGIN_ROOT}\n` }), [
    `${cmd}:7: CLAUDE variable not allowed: \${CLAUDE_PLUGIN_ROOT}`,
  ]);
});

test("skill and subagent names", () => {
  const skill = "extensions/tars/skills/tars-status/SKILL.md";
  assert.deepEqual(
    withChange({ [skill]: "---\nname: tars-other\ndescription: d\n---\n" }).filter((p) =>
      p.includes("differs"),
    ),
    [`${skill}:2: name differs from folder: tars-other vs tars-status`],
  );
  assert.ok(
    run({
      ...valid(),
      "extensions/tars/skills/status/SKILL.md": "---\nname: status\ndescription: d\n---\n",
    }).includes(
      "extensions/tars/skills/status/SKILL.md:2: name must be tars or start with tars-: status",
    ),
  );
  const agent = run({
    ...valid(),
    "extensions/tars/agents/tars-judge.md": "---\nname: judge\ndescription: d\n---\n",
  });
  assert.ok(
    agent.includes(
      "extensions/tars/agents/tars-judge.md:2: name differs from file name: judge vs tars-judge",
    ),
  );
  assert.ok(
    agent.includes(
      "extensions/tars/agents/tars-judge.md:2: name must be tars or start with tars-: judge",
    ),
  );
  assert.ok(
    run({
      ...valid(),
      "extensions/tars/agents/tars-ok.md": "---\nname: tars-ok\ndescription: d\n---\n",
    }).length === 0,
  );
});

test("missing keys in skills and subagents; skill without SKILL.md", () => {
  const skill = "extensions/tars/skills/tars-status/SKILL.md";
  const problems = withChange({ [skill]: "---\nfoo: bar\n---\n" });
  assert.ok(problems.includes(`${skill}:1: missing key: name`));
  assert.ok(problems.includes(`${skill}:1: missing key: description`));
  const agent = run({ ...valid(), "extensions/tars/agents/tars-x.md": "---\nname: tars-x\n---\n" });
  assert.deepEqual(agent, ["extensions/tars/agents/tars-x.md:1: missing key: description"]);
  const empty = run(valid(), ["extensions/tars/skills/tars-empty"]);
  assert.deepEqual(empty, ["extensions/tars/skills/tars-empty/SKILL.md:1: not found"]);
});

test("names are unique across commands, skills and subagents", () => {
  const files = {
    ...valid(),
    "extensions/tars/commands/tars-status.md": COMMAND,
  };
  assert.deepEqual(run(files), [
    "extensions/tars/skills/tars-status/SKILL.md:2: name already used by extensions/tars/commands/tars-status.md: tars-status",
  ]);
});

test("a command naming an unknown skill or subagent", () => {
  const cmd = "extensions/tars/commands/tars.md";
  assert.deepEqual(withChange({ [cmd]: `${COMMAND}Then use tars-missing.\n` }), [
    `${cmd}:7: unknown skill or subagent: tars-missing`,
  ]);
  const withAgent = {
    ...valid(),
    [cmd]: `${COMMAND}Then ask tars-judge.\n`,
    "extensions/tars/agents/tars-judge.md": "---\nname: tars-judge\ndescription: d\n---\n",
  };
  assert.deepEqual(run(withAgent), []);
});

test("a skill naming a script that does not exist", () => {
  const skill = "extensions/tars/skills/tars-status/SKILL.md";
  assert.deepEqual(withChange({ [skill]: `${SKILL}And node ../../scripts/missing.mjs\n` }), [
    `${skill}:7: script not found: ../../scripts/missing.mjs`,
  ]);
});

test("empty component folders and a plugin without skills are fine", () => {
  const files = valid();
  delete files["extensions/tars/skills/tars-status/SKILL.md"];
  files["extensions/tars/commands/tars.md"] =
    "---\ndescription: d\nallowPromptArgument: true\n---\nHello.\n";
  assert.deepEqual(run(files, ["extensions/tars/commands", "extensions/tars/skills"]), []);
});

const RULES = "# Area\n\n## a-b: Statement\n\n- **Severity:** minor\n- **Look for:** x\n";

test("profile rule files are checked, other files are ignored", () => {
  const base = "extensions/tars/profiles/x";
  assert.deepEqual(
    withChange({
      [`${base}/area.md`]: RULES,
      [`${base}/profile.json`]: "{",
      [`${base}/notes.txt`]: "z",
    }),
    [],
  );
  assert.equal(
    checkMarketplace(memoryFs({ ...valid(), [`${base}/area.md`]: RULES }), "1.2.3").files,
    5,
  );
  assert.deepEqual(
    withChange({
      [`${base}/area.md`]: "# Area\n\n## a-b: S\n- **Severity:** big\n- **Look for:** x\n",
    }),
    [`${base}/area.md:4: rule a-b: severity must be blocker, major, minor or nit (got big)`],
  );
});

test("profile rule files: nested and badly named files", () => {
  const base = "extensions/tars/profiles/x";
  assert.deepEqual(
    withChange({ [`${base}/sub/deep/area.md`]: RULES, [`${base}/Bad_Name.md`]: RULES }),
    [
      `${base}/Bad_Name.md:1: rule file name must be lowercase words joined by -`,
      `${base}/sub/deep/area.md:1: rule file must sit at the top of its profile folder`,
    ],
  );
});
