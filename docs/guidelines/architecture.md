# Architecture

How TARS is put together and what may depend on what. What it does: [product.md](product.md).

## Parts

| Part | What it is | Who runs it |
|---|---|---|
| Commands | Short entry points the user types (`/tars`, `/tars-review`, `/tars-mr-describe`). Every command name is `tars` or starts with `tars-` ([why](extension-format.md#components)) | The user |
| Skills | Procedures and knowledge (review procedure, MR standard, voice, project context) | The agent, when a command or task needs them |
| Subagents | Focused reviewers for `deep` reviews | The `tars-code-review` skill |
| Profiles | Guidelines for a stack, plus a language-neutral baseline | Loaded by `tars-project-context` |
| Scripts | Node scripts for everything deterministic: config, detection, validation, rendering, GitLab calls | Skills, as `node ../../scripts/<name>.mjs` ([how](extension-format.md#scripts)); commands hand off to skills |
| Schemas | JSON Schemas for review output and config | Scripts and tests |

Commands stay short and hand off to skills. Anything that must give the same result every time
belongs in a script, not in a prompt.

## Dependency rules

- Scripts are split into **core** (config, stack detection, guideline resolution, target
  resolution, schema validation, renderers other than `gitlab`) and **adapters** (`vcs/gitlab`,
  later `tracker/jira`).
- Core never imports an adapter. Adapters implement an interface that core defines.
- Only the `vcs` adapter and the `tars-vcs` skill know about GitLab.
- Only files under `profiles/` name a specific stack. That covers code that decides something:
  `src/core` and `src/bin` name none (a test greps them). Tests, fixtures under `evals/` and
  docs name stacks as data and documentation.

## Guideline resolution

Used by every command, through the `tars-project-context` skill and its script.

1. **Project layer:** `.tars/guidelines/`, `.junie/guidelines.md`, `AGENTS.md`, `CLAUDE.md`,
   `CONTRIBUTING.md`, `README.md`, `docs/`, and any paths in `guidelines.extra`.
2. **Stack layer:** bundled profiles chosen from marker files ([how](#stack-detection)).
   - `java-spring`: `pom.xml` or `build.gradle` with Spring Boot dependencies
   - `java-jersey`: Jersey / JAX-RS dependencies
   - `react-vite`: `package.json` with `react` and `vite`
3. **Baseline layer:** language-neutral rules.

Higher layers win. Every output records which sources it used.

## Stack detection

Detection rules live in each profile, so core code names no stack. Each profile folder
`extensions/tars/profiles/<name>/` holds a `profile.json`
([schema](../../schemas/profile.v1.json)):

```json
{
  "name": "java-spring",
  "description": "Java with Spring Boot",
  "detect": [{ "file": "pom.xml", "contains": ["<groupId>org\\.springframework\\.boot</groupId>"] }],
  "skipDirs": ["target", "build", ".gradle"]
}
```

- `name` equals the folder. `description` is one line.
- `detect` is a non-empty list of markers; the profile matches when **any** marker matches. A
  marker matches a file whose base name equals `file` and whose text matches **all** `contains`
  regular expressions (flag `m`); with no `contains` the file existing is enough. Files over
  1 MiB are skipped.
- `skipDirs` are folder names the search never enters. The search skips the union over all
  profiles.

**Search.** From the project root, the root itself and folders up to 3 levels below it
(`apps/web/package.json` is level 2). Folders whose name starts with `.` are never entered, nor
are symlinks followed. A repository can match several stacks (a Spring Boot app that uses Jersey
matches both Java profiles). Results are sorted by stack name, each with the marker files that
matched, relative to the root.

**`stacks` in config.** `auto` (default) detects (`source: "detected"`). A list names the profiles
to use, with no search (`source: "config"`, no markers).

**The `stacks` script:** `node ../../scripts/stacks.mjs [--project <dir>]`. It reads profiles from
`../profiles/` next to itself.

- **Exit 0:** one JSON line: `root`, `source` and `stacks`, a list of `{ name, markers }`. No
  stack found is `"stacks": []`.
- **Exit 1:** invalid config, with the stderr of `config.mjs` (unknown profile names included).
- **Exit 2:** the script cannot run: a bad option, `--project` not a directory, a missing
  profiles folder, or a `profile.json` that does not parse or fails its schema
  (`stacks: invalid profile java-spring: <first problem>`).

## The `.tars/` folder in a user's project

```
.tars/
  config.yml      committed
  guidelines/     committed, optional
  .gitignore      written by TARS, ignores the folders below
  reviews/        <timestamp>-<target>.json and its renderings
  mr/             MR description drafts
```

Later slices add `onboarding/`, `explain/`, `test-gaps/` and `diagrams/`.

## Configuration

Two files, merged:

- **Personal:** `$XDG_CONFIG_HOME/tars/config.yml`. When `XDG_CONFIG_HOME` is unset, empty or not
  an absolute path (the XDG spec says to ignore a relative one), `~/.config/tars/config.yml`.
  Same on Linux and macOS. `.tars/` only ever means a project: TARS never reads or writes
  `~/.tars/`.
- **Project** (wins): `<root>/.tars/config.yml`.

Only `.yml` is read. Every key is optional and validated against
[schemas/config.v1.json](../../schemas/config.v1.json). No secrets: unknown keys are errors, so a
`token` key is refused.

**Project root.** Walk up from the working directory (itself included) and stop at the first
directory that holds a `.tars/` directory or a `.git` entry (directory or file, so worktrees and
submodules count). A `.tars` that is a file does not count. When nothing matches, the root is the
working directory. No `git` process is started. A package with its own `.tars/` inside a
repository is its own root.

**Merge.** A missing, empty or comment-only file sets nothing. Each file is parsed and validated
on its own, so errors name the right file and line. Then mappings merge key by key, scalars and
lists from the project replace the personal ones (lists are never joined), and defaults fill what
neither file sets. Every key of the result records its origin: `default`, `personal` or
`project`.

### Keys and defaults

| Key | Allowed | Default |
|---|---|---|
| `version` | `1` | `1` |
| `voice.humor` | integer 0–100 | `30` |
| `review.defaultLevel` | `quick`, `standard`, `deep` | `standard` |
| `review.renderers` | non-empty list, no repeats, of `chat`, `md`, `html`, `gitlab` | `[chat, md]` |
| `review.ignore` | list of globs | `["**/generated/**", "**/*.lock", "**/dist/**"]` |
| `stacks` | `auto`, or a non-empty list of profile names (lowercase words joined by `-`) | `auto` |
| `guidelines.extra` | list of paths, relative to the project root | `[]` |
| `vcs.host` | `gitlab` | `gitlab` |
| `vcs.url` | starts with `http://` or `https://` | unset |
| `tracker.type` | `jira` | `jira` |
| `tracker.baseUrl` | starts with `http://` or `https://` | unset (no ticket links) |
| `tracker.keyPattern` | a valid JavaScript regular expression | `[A-Z][A-Z0-9]+-\d+` |
| `mr.titleFormat` | non-empty; placeholders only `{key}`, `{type}`, `{summary}` | `{key} {type}: {summary}` |

`null` (a key with no value) is a type error, not "use the default". `stacks` names are checked
against the bundled profiles: the `config` script reads the profiles folder for that, and a name
that is not there is a problem like any other (`stacks[1]: unknown profile "x" (available: …)`).

### The `config` script

`node ../../scripts/config.mjs [--project <dir>]` (`src/bin/config.ts`). Skills run it; it only
reads.

- **Exit 0:** one JSON line on stdout: `root`, `files` (`personal` and `project`, the absolute
  path when the file exists, else `null`), `config` (every key with defaults filled; unset
  optional keys omitted) and `origin` (dotted key to origin).
- **Exit 1:** invalid config. Stdout is empty; stderr has one line per problem from both files,
  personal first, then by line, and ends with `config: <k> problems`:
  ```
  ~/.config/tars/config.yml:3: voice.humor: must be an integer from 0 to 100 (got 150)
  .tars/config.yml:5: review.levl: unknown key
  ```
  The personal file shows as `~/…` (absolute outside home), the project file relative to the
  working directory. The line is the offending value's, or the key's for an unknown key. A value
  quoted in a message is cut to 40 characters.
- **Exit 2:** the script cannot run: an unknown option, `--project` not a directory, a config
  path that cannot be read, or a profiles folder that cannot be read or holds an invalid
  `profile.json`. Stderr is `config: <message>`.

Example of a full config:

```yaml
version: 1
voice:
  humor: 30
review:
  defaultLevel: standard
  renderers: [chat, md]
  ignore: ["**/generated/**", "**/*.lock", "**/dist/**"]
stacks: auto
guidelines:
  extra: [docs/architecture.md]
vcs:
  host: gitlab
  url: https://gitlab.example.internal
tracker:
  type: jira
  baseUrl: https://example.atlassian.net
  keyPattern: "[A-Z][A-Z0-9]+-\\d+"
mr:
  titleFormat: "{key} {type}: {summary}"
```

## Review flow

1. Resolve the target and project context.
2. The model reviews at the chosen level and writes review JSON.
3. A script validates it against the review schema. One repair attempt on failure.
4. Scripts render it with each requested renderer.

The review JSON records the target's commit hashes and each finding's diff side, so the `gitlab`
renderer can place inline comments, and each finding's rule source, so findings can be traced.
The exact schema is agreed in its own step.

## Repository layout

Confirmed by the format spike (step 0.4); the formats and what was tested are in
[extension-format.md](extension-format.md). One plugin tree and one marketplace manifest serve
Junie and Claude Code.

```
.claude-plugin/marketplace.json     read by both tools
extensions/tars/
  .claude-plugin/plugin.json
  skills/   commands/   agents/   guidelines/ (Junie only)   profiles/
  scripts/    built bundles, never edited by hand
src/
  bin/        one entry per script, bundled to extensions/tars/scripts/<name>.mjs
  core/       library code
  dev/        dev tools, never bundled
schemas/
evals/        fixture repositories and the evaluation runner
docs/
```

## Schemas

JSON Schemas live in `schemas/`, draft 2020-12, with `additionalProperties: false` and a `default`
and `description` on every property. Each carries `"x-schemaVersion": "<major>.<minor>"`. A
compatible change (a new optional key, a wider enum) bumps the minor. An incompatible change
makes a new file (`config.v2.json`) and a new `version`. Every bump is logged here. A test
compiles every file in `schemas/` under strict Ajv and checks that the config schema's defaults
match `DEFAULT_CONFIG`.

| Schema | Version | Step |
|---|---|---|
| `config.v1.json` | 1.0 | 1.1 |
| `profile.v1.json` | 1.0 | 1.2 |
