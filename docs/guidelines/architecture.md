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
- Only files under `profiles/` name a specific stack.

## Guideline resolution

Used by every command, through the `tars-project-context` skill and its script.

1. **Project layer:** `.tars/guidelines/`, `.junie/guidelines.md`, `AGENTS.md`, `CLAUDE.md`,
   `CONTRIBUTING.md`, `README.md`, `docs/`, and any paths in `guidelines.extra`.
2. **Stack layer:** bundled profiles chosen from marker files.
   - `java-spring`: `pom.xml` or `build.gradle` with Spring Boot dependencies
   - `java-jersey`: Jersey / JAX-RS dependencies
   - `react-vite`: `package.json` with `react` and `vite`
3. **Baseline layer:** language-neutral rules.

Higher layers win. Every output records which sources it used.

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

Two files merged: `~/.tars/config.yml` (personal) and `<project>/.tars/config.yml` (project,
wins). Every key is optional and validated against `schemas/config.v1.json`. No secrets.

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
