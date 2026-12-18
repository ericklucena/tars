# Agent index

A lookup table for coding agents. Find the area you are working on and open only what it lists.
This page **points**; it does not decide. The rules are in [AGENTS.md](../AGENTS.md) and the
guidelines.

The repository holds docs, workflow files and the build skeleton so far. Areas are added here as
the steps in [plan.md](plan.md) create them.

## Where does it go?

| You are adding… | Put it in | Read first |
|---|---|---|
| A requirement or behaviour change | `docs/guidelines/product.md` | [product.md](guidelines/product.md) |
| A structural decision | `docs/guidelines/architecture.md` | [architecture.md](guidelines/architecture.md) |
| A tool or dependency | `docs/guidelines/stack.md` | [stack.md](guidelines/stack.md) |
| A test layer or release check | `docs/guidelines/testing.md` | [testing.md](guidelines/testing.md) |
| A skill, command, subagent, hook or manifest | `extensions/tars/` | [extension-format.md](guidelines/extension-format.md) |
| A change to the development workflow | `.case/project.md` | [development.md](development.md#how-work-is-organized) |

## Areas

### Development workflow

| | |
|---|---|
| Permissions | `.claude/settings.json` |
| CASE settings | `.case/project.md` (for `/case:next`, `/case:implement`, `/case:finish`) |

### Planning and decisions

| | |
|---|---|
| Plan | `docs/plan.md`, `docs/plan-history.md` |
| Guidelines | `docs/guidelines/` |
| Design record (decides nothing) | `docs/archive/brainstorm.md` |

### Scripts and build

| | |
|---|---|
| Script entries (one bundle each) | `src/bin/*.ts` |
| Core library code | `src/core/` |
| Dev tools, never bundled | `src/dev/build.ts`, `src/dev/check-docs.ts`, `src/dev/docs/`, `src/dev/eval/` |
| Tests | `src/**/*.test.ts`, next to the code |
| Tool config | `package.json`, `tsconfig.json`, `biome.json`, `.gitattributes` |
| Guidelines | [stack.md](guidelines/stack.md) § TypeScript, [testing.md](guidelines/testing.md) § Docs check, [development.md](development.md) |

### CI

| | |
|---|---|
| Pipelines (kept equivalent) | `.gitlab-ci.yml`, `.forgejo/workflows/ci.yml` |
| Check scripts | `src/dev/check-bundles.ts` |
| Release (version bump) | `src/dev/release.ts`, `src/dev/release-version.ts`, [testing.md](guidelines/testing.md) § Before each release |
| Guidelines | [testing.md](guidelines/testing.md) § CI |

### Extension

| | |
|---|---|
| Marketplace | `.claude-plugin/marketplace.json` |
| Plugin | `extensions/tars/.claude-plugin/plugin.json`, `extensions/tars/commands/`, `extensions/tars/skills/`, `extensions/tars/agents/` |
| `/tars` command | `extensions/tars/commands/tars.md`, `extensions/tars/skills/tars-router/SKILL.md`, `extensions/tars/skills/tars-config/SKILL.md`, `src/dev/docs/router-skill.test.ts` |
| Shared skills (voice, project context) | `extensions/tars/skills/tars-voice/SKILL.md`, `extensions/tars/skills/tars-project-context/SKILL.md` |
| Check | `src/dev/docs/extension.ts`, `src/dev/docs/frontmatter.ts` |
| Guidelines | [extension-format.md](guidelines/extension-format.md) |

### Config

| | |
|---|---|
| Schema | `schemas/config.v1.json` |
| Code | `src/core/config/`, `src/core/context.ts`, `src/core/status/`, `src/bin/config.ts`, `src/bin/status.ts`, `src/bin/set.ts` |
| Guidelines | [architecture.md](guidelines/architecture.md) § Configuration and § Schemas, [product.md](guidelines/product.md) C3 |

### Stacks

| | |
|---|---|
| Schema | `schemas/profile.v1.json` |
| Code | `src/core/stacks/`, `src/bin/stacks.ts` |
| Profiles (one manifest each) | `extensions/tars/profiles/` |
| Rule files | `extensions/tars/profiles/baseline/`, `extensions/tars/profiles/java/`, `extensions/tars/profiles/java-spring/`, `extensions/tars/profiles/java-jersey/`, `extensions/tars/profiles/react-vite/` |
| Fixture repositories | `evals/repos/` |
| Guidelines | [architecture.md](guidelines/architecture.md) § Stack detection |

### Review

| | |
|---|---|
| Schema | `schemas/review.v1.json`, `schemas/review-draft.v1.json` |
| Code | `src/core/review/`, `src/bin/review.ts`, `src/bin/scope.ts`, `src/core/glob.ts`; fixing a finding: `src/bin/finding.ts` |
| Renderers (chat, Markdown, HTML) and shared Markdown and HTML helpers | `src/core/review/render/` (the not-reviewed and sources sections, shared with test gaps, are in `src/core/review/render/sections.ts`), `src/core/markdown.ts`, `src/core/html.ts` |
| Skill | `extensions/tars/skills/tars-review/SKILL.md`, `src/dev/docs/review-skill.test.ts`; `/tars-fix`: `extensions/tars/skills/tars-fix/SKILL.md`, `src/dev/docs/fix-skill.test.ts` |
| The five `deep` specialists | `extensions/tars/agents/`, `src/core/review/specialists.ts`, `src/dev/docs/agents.test.ts` |
| Test vectors and expected renderer outputs | `src/core/review/vectors/`, `src/core/review/render/expected/` |
| Guidelines | [architecture.md](guidelines/architecture.md) § Review schema, § The review draft, § The review script and § Review scope, § Fixing a finding, [product.md](guidelines/product.md) § Severities and confidence, R1–R5, R10 |

### Diagrams

| | |
|---|---|
| Schemas | `schemas/diagram.v1.json`, `schemas/diagram-draft.v1.json`, `schemas/diagram-file.v1.json` |
| Code | `src/core/diagram/types.ts`, `src/core/diagram/validate.ts`, `src/core/diagram/check.ts`, `src/core/diagram/sources.ts`, `src/core/diagram/draft.ts`, `src/core/diagram/render/text.ts`, `src/core/diagram/render/mermaid.ts`, `src/core/diagram/render/words.ts`, `src/core/diagram/render/markdown.ts`, `src/core/diagram/render/chat.ts`, `src/bin/diagram.ts` |
| Skill | `extensions/tars/skills/tars-diagram/SKILL.md`, `src/dev/docs/diagram-skill.test.ts` |
| Test vectors and expected output | `src/core/diagram/vectors/`, `src/core/diagram/file-vectors/`, `src/core/diagram/render/expected/` |
| Guidelines | [architecture.md](guidelines/architecture.md) § Diagrams, [product.md](guidelines/product.md) D1 |

### Explanations, guides and brainstorms

| | |
|---|---|
| Schemas | `schemas/document.v1.json`, `schemas/document-draft.v1.json`, `schemas/document-file.v1.json` |
| Code | `src/core/document/types.ts`, `src/core/document/validate.ts`, `src/core/document/check.ts`, `src/core/document/sources.ts`, `src/core/document/draft.ts`, `src/core/document/render/words.ts`, `src/core/document/render/markdown.ts`, `src/core/document/render/chat.ts`, `src/bin/document.ts` |
| Skill | `extensions/tars/skills/tars-explain/SKILL.md`, `src/dev/docs/explain-skill.test.ts`; the guide: `extensions/tars/skills/tars-onboard/SKILL.md`, `src/dev/docs/onboard-skill.test.ts`; the brainstorm: `extensions/tars/skills/tars-grill/SKILL.md`, `src/dev/docs/grill-skill.test.ts` |
| Test vectors and expected output | `src/core/document/vectors/`, `src/core/document/render/expected/` |
| Guidelines | [architecture.md](guidelines/architecture.md) § Documents (§ The guide for O1, § The brainstorm for B1), [product.md](guidelines/product.md) E1, O1, B1 |

### Evaluation

| | |
|---|---|
| Fixture bases | `evals/repos/` |
| Seeded cases (a case file and the changed files for each) | `evals/cases/` |
| MR description cases (branch, commits, config, review) | `evals/mr-cases/` |
| Test-gap cases (seeded gaps and code no gap may name) | `evals/gap-cases/` |
| Code | `src/dev/eval/` (case loader, repository builder, matcher, scores, agent (Junie, Claude Code) and run helpers, fake agent), `src/dev/eval-score.ts`, `src/dev/eval-run.ts`; the final answer of a run: `src/dev/eval/answer.ts`, `src/dev/eval-answers.ts`; MR descriptions: `src/dev/eval/mr-case.ts`, `src/dev/eval/mr-repo.ts`, `src/dev/eval/mr-check.ts`, `src/dev/eval/mr-fixtures.ts`, `src/dev/eval-mr-check.ts`; test gaps: `src/dev/eval/gap-case.ts`, `src/dev/eval/gap-check.ts`, `src/dev/eval/gap-fixtures.ts`, `src/dev/eval-gap-check.ts`; the report layout both checkers share: `src/dev/eval/check-report.ts`; ticket cases (5.9): a ticket record beside a case, `src/dev/eval/ticket-fixture.ts`, `src/dev/eval/alignment.ts` |
| Results (committed baselines, with each run's answer) | `evals/results/` |
| Guidelines | [testing.md](guidelines/testing.md) § Evaluation suite, § MR description evaluation and § Test-gap evaluation, [product.md](guidelines/product.md) N1 |

### Output

| | |
|---|---|
| Code | `src/core/output/store.ts`, `src/core/output/open.ts` (opens the saved review), `src/core/output/slug.ts`, `src/core/output/draft-file.ts` (the draft's place, shared by the `review`, `mr`, `test-gaps`, `diagram` and `document` scripts) |
| Guidelines | [architecture.md](guidelines/architecture.md) § The .tars/ folder in a user's project ("Writing output"), [product.md](guidelines/product.md) C5 |

### Target

| | |
|---|---|
| Code | `src/core/target/`, `src/bin/target.ts` |
| Test helper (temporary git repositories) | `src/core/target/test-repo.ts` |
| Guidelines | [architecture.md](guidelines/architecture.md) § Target resolution, [product.md](guidelines/product.md) C6 |

### MR description

| | |
|---|---|
| Code | `src/core/mr/types.ts`, `src/core/mr/form.ts`, `src/core/mr/sources.ts`, `src/core/mr/title.ts`, `src/core/mr/draft.ts`, `src/core/mr/check.ts`, `src/core/mr/validate.ts`, `src/core/mr/render/markdown.ts`, `src/core/mr/render/chat.ts`, `src/core/review/latest.ts`, `src/core/tickets/file.ts`, `src/bin/mr.ts` |
| Schemas | `schemas/mr.v2.json`, `schemas/mr-draft.v2.json` |
| Extension | `extensions/tars/skills/tars-mr-describe/SKILL.md`, `src/dev/docs/mr-describe-skill.test.ts` |
| Tests and vectors | `src/core/mr/*.test.ts`, `src/core/mr/render/render.test.ts`, `src/core/review/latest.test.ts`, `src/bin/mr.test.ts`, `src/core/mr/vectors/`, `src/core/mr/render/expected/` |
| Guidelines | [architecture.md](guidelines/architecture.md) § MR description, [product.md](guidelines/product.md) M1–M5 |

### Test gaps

| | |
|---|---|
| Schemas | `schemas/test-gaps.v1.json`, `schemas/test-gaps-draft.v1.json` |
| Code | `src/core/test-gaps/types.ts`, `src/core/test-gaps/render/words.ts`, `src/core/test-gaps/render/chat.ts`, `src/core/test-gaps/render/markdown.ts`, `src/core/test-gaps/draft.ts`, `src/core/test-gaps/check.ts`, `src/core/test-gaps/validate.ts`, `src/bin/test-gaps.ts` |
| Extension | `extensions/tars/skills/tars-test-gaps/SKILL.md`, `src/dev/docs/test-gap-skill.test.ts` |
| Tests and vectors | `src/core/test-gaps/*.test.ts`, `src/bin/test-gaps.test.ts`, `src/core/test-gaps/render/render.test.ts`, `src/core/test-gaps/vectors/`, `src/core/test-gaps/render/expected/` |
| Guidelines | [architecture.md](guidelines/architecture.md) § Test gaps, [product.md](guidelines/product.md) TG1 and § Risk in a test-gap report |

### Ticket

| | |
|---|---|
| Code | `src/core/ticket.ts`, shown by `src/bin/scope.ts` and `src/bin/status.ts` |
| Tests | `src/core/ticket.test.ts`, `src/bin/scope.test.ts`, `src/bin/status.test.ts` |
| Guidelines | [architecture.md](guidelines/architecture.md) § Ticket key, [product.md](guidelines/product.md) T1, T2 |

### Ticket reading

The record, the ADF converter (5.3), the `ticket` script, the credentials check and the Jira client (5.4), and the `tars-ticket` skill with the `/tars` tickets line (5.5) are built, and so are the review's ticket alignment (5.6, 5.7: `extensions/tars/skills/tars-review/SKILL.md` § 3b, `src/dev/docs/review-skill.test.ts`); and so is the MR description's (5.8: `extensions/tars/skills/tars-mr-describe/SKILL.md` §§ 2, 3, 5, `src/bin/mr.ts`, the shared record reader `src/core/tickets/file.ts`).

| | |
|---|---|
| Schemas | `schemas/ticket.v1.json` |
| Code | `src/core/tickets/types.ts`, `src/core/tickets/text.ts`, `src/core/tickets/record.ts`, `src/core/tickets/validate.ts`, `src/core/tickets/reader.ts`, `src/core/tickets/read.ts`, `src/bin/ticket.ts`, `src/tracker/jira/adf.ts`, `src/tracker/jira/credentials.ts`, `src/tracker/jira/client.ts`, `extensions/tars/skills/tars-ticket/SKILL.md`, the tickets line in `src/core/status/render.ts` and `src/bin/status.ts` |
| Tests and vectors | `src/core/tickets/*.test.ts`, `src/core/tickets/vectors/`, `src/tracker/jira/*.test.ts`, `src/tracker/jira/vectors/`, `src/bin/ticket.test.ts` |
| Guidelines | [architecture.md](guidelines/architecture.md) § Ticket reading, [product.md](guidelines/product.md) T3, T4, R9, [extension-format.md](guidelines/extension-format.md) E50 to E56 |

### Guidelines

| | |
|---|---|
| Code | `src/core/guidelines/`, `src/core/guidelines/rules.ts` (rule file parser and references), `src/bin/guidelines.ts` |
| Fixture with guideline files | `evals/repos/mixed/` |
| Guidelines | [architecture.md](guidelines/architecture.md) § Guideline resolution and § Profile rules, [extension-format.md](guidelines/extension-format.md) § Project guideline files |

## Generated files: never edit by hand

| File | Source | Regenerate |
|---|---|---|
| `extensions/tars/scripts/` | `src/` | `npm run build` |

## Checks

| Command | What it proves |
|---|---|
| `npm run check` | Types, lint, docs links and index paths, the extension check, tests |
| `npm run build` | Bundles build |
| `npm run check:bundles` | Bundles are rebuilt and match the commit (CI) |
