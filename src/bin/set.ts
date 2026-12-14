import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { editConfigText } from "../core/config/edit.ts";
import {
  CONFIG_KEYS,
  type ConfigKey,
  parseValue,
  resolveKey,
  SHORT_NAMES,
  valueAt,
} from "../core/config/keys.ts";
import {
  ConfigReadError,
  displayPath,
  formatProblems,
  personalConfigPath,
} from "../core/config/load.ts";
import { mergeConfig } from "../core/config/merge.ts";
import type { ConfigProblem } from "../core/config/types.ts";
import { validateConfig } from "../core/config/validate.ts";
import { readYaml } from "../core/config/yaml.ts";
import { projectRoot } from "../core/context.ts";
import { ensureTars } from "../core/output/store.ts";
import { loadProfiles, ProfileError } from "../core/stacks/profiles.ts";

const USAGE =
  "usage: set [--project <dir>] [--file personal|project] [--dry-run] (<key> <value> | --unset <key>)";

class Exit extends Error {
  code: 1 | 2;
  lines: string[];
  constructor(code: 1 | 2, lines: string[]) {
    super(lines[0]);
    this.code = code;
    this.lines = lines;
  }
}

const refuse = (...lines: string[]): never => {
  throw new Exit(1, [...lines, "set: nothing written"]);
};

function problemLines(problems: ConfigProblem[]): string[] {
  return formatProblems(problems).trimEnd().split("\n").slice(0, -1);
}

/** The file's text, or `null` when it does not exist. */
async function readOrNull(path: string, shown: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new Exit(2, [`set: cannot read ${shown}: ${(e as Error).message}`]);
  }
}

/** The parsed, valid content of a file; `null` when it is invalid, `undefined` when empty. */
function parsed(text: string | null, shown: string, known: string[]) {
  if (text === null) return { value: undefined as object | undefined, problems: [] };
  const yaml = readYaml(text);
  if (!yaml.ok) {
    return {
      value: undefined,
      problems: yaml.problems.map((p) => ({ ...p, key: "", file: shown })),
    };
  }
  const problems = validateConfig(yaml.value, yaml.lineOf, known).map((p) => ({
    ...p,
    file: shown,
  }));
  return { value: yaml.value as object | undefined, problems };
}

async function run(): Promise<object> {
  let args: { values: Record<string, string | boolean | undefined>; positionals: string[] };
  try {
    args = parseArgs({
      options: {
        project: { type: "string" },
        file: { type: "string" },
        unset: { type: "string" },
        "dry-run": { type: "boolean" },
      },
      allowPositionals: true,
    });
  } catch (e) {
    throw new Exit(2, [`set: ${(e as Error).message.split("\n")[0]}`]);
  }
  const { project, file, unset } = args.values as Record<string, string | undefined>;
  const dryRun = args.values["dry-run"] === true;
  const words = args.positionals;
  if (file !== undefined && file !== "personal" && file !== "project") {
    throw new Exit(2, ["set: --file must be personal or project"]);
  }
  const name = unset ?? words[0];
  const text = unset !== undefined ? "" : words.slice(1).join(" ");
  if (name === undefined || (unset !== undefined ? words.length > 0 : text.trim() === "")) {
    throw new Exit(2, [`set: ${USAGE}`]);
  }

  const cwd = process.cwd();
  const root = await projectRoot(cwd, project);
  if (root === null) throw new Exit(2, [`set: --project is not a directory: ${project}`]);

  const key: ConfigKey | undefined = resolveKey(name);
  if (!key) {
    return refuse(
      name === "version"
        ? 'set: "version" cannot be changed'
        : `set: unknown key ${JSON.stringify(name)} (keys: ${CONFIG_KEYS.map((k) => k.path).join(", ")}; short names: ${Object.keys(SHORT_NAMES).join(", ")})`,
    );
  }
  let value: unknown;
  if (unset === undefined) {
    const result = parseValue(key, text);
    if (!result.ok) return refuse(`set: ${result.message}`);
    value = result.value;
  }

  const home = homedir();
  const scope = (file ?? key.file) as "personal" | "project";
  const personalPath = personalConfigPath(process.env, home);
  const projectPath = join(root, ".tars", "config.yml");
  const paths = { personal: personalPath, project: projectPath };
  const shown = {
    personal: displayPath(personalPath, home, root, "personal"),
    project: displayPath(projectPath, home, root, "project"),
  };
  const known = (await loadProfiles(fileURLToPath(new URL("../profiles/", import.meta.url)))).map(
    (p) => p.name,
  );

  const before = await readOrNull(paths[scope], shown[scope]);
  const current = parsed(before, shown[scope], known);
  const path = key.path.split(".");
  // Only a mapping (or an empty file) can be edited: YAML errors and a list or text at the top
  // are refused with the problems the config script would show.
  const top = current.value as unknown;
  const editable =
    before === null ||
    (readYaml(before).ok &&
      (top === undefined || (typeof top === "object" && top !== null && !Array.isArray(top))));
  if (!editable) return refuse(...problemLines(current.problems as ConfigProblem[]));
  const edit = editConfigText(before, path, value);

  const after = parsed(edit.text, shown[scope], known);
  if (edit.changed && after.problems.length > 0) {
    return refuse(...problemLines(after.problems as ConfigProblem[]));
  }

  const otherScope = scope === "personal" ? "project" : "personal";
  const other = parsed(
    await readOrNull(paths[otherScope], shown[otherScope]),
    shown[otherScope],
    known,
  );
  let effective: { value: unknown; origin: string } | null = null;
  if (other.problems.length === 0 && after.problems.length === 0) {
    const merged =
      scope === "personal"
        ? mergeConfig(after.value, other.value)
        : mergeConfig(other.value, after.value);
    effective = {
      value: valueAt(merged.config, path) ?? null,
      origin: merged.origin[key.path] ?? "default",
    };
  }

  const written = edit.changed && !dryRun;
  if (written) {
    try {
      // The project file is inside .tars/, which must ignore itself from its first write.
      if (scope === "project") await ensureTars(root);
      else await mkdir(dirname(paths[scope]), { recursive: true });
      await writeFile(paths[scope], edit.text);
    } catch (e) {
      throw new Exit(2, [`set: cannot write ${shown[scope]}: ${(e as Error).message}`]);
    }
  }
  return {
    scope,
    file: paths[scope],
    display: shown[scope],
    key: key.path,
    previous: edit.previous ?? null,
    value: value ?? null,
    default: key.default ?? null,
    written,
    created: written && before === null,
    effective,
  };
}

try {
  process.stdout.write(`${JSON.stringify(await run())}\n`);
} catch (e) {
  if (e instanceof Exit) {
    process.stderr.write(`${e.lines.join("\n")}\n`);
    process.exitCode = e.code;
  } else if (e instanceof ConfigReadError || e instanceof ProfileError) {
    process.stderr.write(`set: ${e.message}\n`);
    process.exitCode = 2;
  } else {
    throw e;
  }
}
