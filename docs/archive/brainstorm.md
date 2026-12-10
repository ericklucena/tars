# TARS: brainstorm log

> **This is a record, not a source of truth.** It shows how the design was reached during the brainstorm of 2026-12-09 and 2026-12-10, and is no longer updated. The decisions now live in [guidelines/](../guidelines/) and the work in [plan.md](../plan.md). Where this file differs from them, they win. The phases named here became the slices of the plan.

**TARS Ain't Regular Skills.** A working record of decisions and open questions for the TARS extension set.

## Decisions

| # | Topic | Decision |
|---|---|---|
| D1 | Audience | Personal use first, later shared with the team. Not public. |
| D2 | Target agents | Junie first. Claude Code compatibility is desirable, not required. |
| D3 | Git host | GitLab first. Host-specific operations sit behind a thin adapter so GitHub can be added. |
| D4 | Stack | Language-neutral core. Main stack: Java (Spring Boot, Jersey) and React (npm, Vite). |
| D5 | Priorities | 1. Code review consistency and depth. 2. MR descriptions. Then onboarding, explanations, test gaps. Architecture and diagrams after. |
| D6 | Guidelines | Generic skills first. Each command resolves guidelines in layers: project, then bundled stack profile, then generic baseline. |
| D7 | Outputs | Complex outputs are written to `.tars/` inside the project, organized by type. |
| D8 | Review format | Reviews are produced as JSON in a standard schema, then rendered to Markdown, chat, a browser page or GitLab comments. |
| D9 | MR descriptions | No team standard exists. TARS defines one. |
| D10 | Jira | Jira is the issue tracker. Integration is welcome. |
| D11 | Review levels | Reviews come in several depth levels. |
| D12 | Existing docs | Most projects have only a README, sometimes extra docs. Bundled stack profiles carry most of the weight at first. |
| D13 | Identity | Name is TARS, after the robot in *Interstellar*. Responses are direct and light, never padded. |
| D14 | Default review level | `standard`. |
| D15 | Hosting | GitLab is self-hosted. Jira is Cloud. |
| D16 | Ticket keys | Branch names usually start with the Jira key. Extract from the branch first, then from commits. |
| D17 | Generated output | `.tars/` output folders are git-ignored. Only `config.yml` and `guidelines/` are committed. |
| D18 | Script runtime | Node 24+, TypeScript bundled with esbuild into single-file scripts. Shell scripts only as thin wrappers, compatible with macOS bash 3.2 and BSD tools. |
| D20 | Operating systems | Linux (most of the team) and macOS. No Windows support. |
| D21 | CI | GitLab CI on Linux runners only. macOS compatibility via the `bash:3.2` image plus a manual check on a Mac before releases. See [guidelines/testing.md](../guidelines/testing.md). |
| D22 | Development workflow | Built with the plan-driven workflow (`/next-step`, `/implement-step`, `/finish-step`), mostly in Claude Code. Rules in `AGENTS.md`. The workflow is for building TARS, not part of it. |
| D19 | Config and voice | Two-level config (personal and project) and the humor bands as proposed. Requirements now live in [guidelines/product.md](../guidelines/product.md), the plan in [plan.md](../plan.md). |

## Proposed architecture (rounds 2–3, not yet agreed)

### Guideline resolution (shared by every command)

1. **Project layer.** `.tars/guidelines/`, `.junie/guidelines.md`, `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `README.md`, `docs/`.
2. **Stack layer.** Bundled profiles chosen from markers in the repo:
   - `java-spring`: `pom.xml` or `build.gradle` with Spring Boot dependencies
   - `java-jersey`: Jersey / JAX-RS dependencies
   - `react-vite`: `package.json` with `react` and `vite`
   - A repo can match several profiles.
3. **Baseline layer.** Generic rules.

Higher layers override lower ones. Every output records which layers were used.

### `.tars/` folder

```
.tars/
  config.yml            # committed: humor setting, Jira base URL, review defaults
  guidelines/           # committed: project-specific overrides (optional)
  reviews/              # generated: <timestamp>-<target>.json (+ rendered .md/.html)
  mr/                   # generated: MR description drafts
  onboarding/           # generated: onboarding guides
  explain/              # generated: explanations
  test-gaps/            # generated: test-gap reports
  diagrams/             # generated: Mermaid sources
```

### Review schema (draft)

```json
{
  "schemaVersion": "1.0",
  "id": "2026-12-09T22-40-00Z-mr-482",
  "createdAt": "2026-12-09T22:40:00Z",
  "tool": { "name": "tars", "version": "0.1.0" },
  "level": "standard",
  "target": {
    "type": "mr",
    "repo": "group/service",
    "refs": { "base": "main", "head": "feature/ABC-123-x", "baseSha": "…", "headSha": "…", "startSha": "…" },
    "mr": { "host": "gitlab", "iid": 482, "url": "…" },
    "ticket": { "key": "ABC-123", "url": "…" }
  },
  "context": {
    "stacks": ["java-spring", "react-vite"],
    "guidelineSources": [{ "layer": "stack", "ref": "java-spring" }]
  },
  "summary": {
    "verdict": "request-changes",
    "headline": "One SQL injection, one missing transaction. Rest is fine.",
    "counts": { "blocker": 1, "major": 1, "minor": 3, "nit": 2 }
  },
  "findings": [
    {
      "id": "F1",
      "severity": "blocker",
      "category": "security",
      "title": "User input concatenated into SQL",
      "detail": "…",
      "location": { "file": "src/main/java/…/UserRepo.java", "startLine": 42, "endLine": 44, "side": "new" },
      "evidence": "…",
      "suggestion": { "text": "Use a bound parameter.", "patch": "…" },
      "confidence": "high",
      "rule": { "layer": "stack", "ref": "java-spring/security#sql" },
      "reviewer": "security"
    }
  ],
  "stats": { "filesChanged": 12, "additions": 340, "deletions": 85 }
}
```

- `refs.*Sha` and `location.side` are what GitLab needs for inline comments.
- `rule` ties each finding to a guideline, so findings are traceable rather than opinions.
- Renderers (Markdown, chat, HTML, GitLab) should be **deterministic scripts**, not the model, so the same JSON always looks the same.

### Review levels

| Level | How it runs | Reports |
|---|---|---|
| `quick` | One pass, no subagents | Blockers and majors only |
| `standard` | One reviewer with the full checklist, then a verification pass | All severities |
| `deep` | Five specialists in parallel (correctness, security, performance, maintainability, tests), verification pass, Jira alignment check | All severities, plus ticket alignment |

### MR description standard (draft)

Title: `ABC-123 <type>: <summary>` with type from `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `perf`.

| Section | When included |
|---|---|
| Summary: why this change exists | Always |
| Ticket link | When a key is found |
| Changes, grouped by area | Always |
| Reviewer guide: where to start, what matters | Always |
| How it was tested | Always (TARS flags it when no evidence exists) |
| Risk and rollback | Always: low, medium or high, with a reason |
| Migrations, config, deployment notes | Only when relevant |
| Screenshots | Only for UI changes (TARS leaves a placeholder) |

Sections that do not apply are left out, not filled with "N/A".

### Jira integration

- **Phase 1:** detect the ticket key from the branch name (then commits), and build the link from `tracker.baseUrl`. No API access needed.
- **Phase 2:** read the ticket (summary, description, acceptance criteria) to check that the change matches it. Jira Cloud fits Atlassian's official remote MCP server; a REST API token is the fallback. Optional: commands work without it.

### Self-hosted GitLab

- `glab` supports self-hosted instances (`glab auth login --hostname <host>`), so the adapter plan holds.
- `vcs.url` in config tells TARS which host to use.

### Voice

- Short and direct. Findings first, no preamble, no filler, no softened bad news.
- Dry humor only in chat, never in files, MR descriptions or GitLab comments.
- `voice.humor` (0–100), after TARS's humor setting. Honesty is not configurable.
- The number maps to bands defined in a shared `voice` skill. The model cannot tell 30 from 35, so the bands are what count:

| Range | Behaviour |
|---|---|
| 0 | No humor |
| 1–40 | At most one dry line per response, in the summary only |
| 41–75 | TARS-style remarks allowed, still never inside findings |
| 76–100 | Same as 75. TARS warns the user, as in the film |

- Humor never targets the developer or appears next to a blocker.
- A `/tars` command shows and changes settings (`/tars humor 60`) and reports the detected stacks, guideline layers and config in effect.

### Configuration

Two levels, merged: `~/.tars/config.yml` (personal defaults) and `<project>/.tars/config.yml` (project, committed, wins). Every key is optional. No secrets: tokens come from `glab auth` and the Jira integration's own auth.

```yaml
version: 1

voice:
  humor: 30

review:
  defaultLevel: standard
  renderers: [chat, md]          # default outputs; html and gitlab on request
  ignore: ["**/generated/**", "**/*.lock", "**/dist/**"]

stacks: auto                     # or an explicit list: [java-spring, react-vite]

guidelines:
  extra: [docs/architecture.md]  # project docs to treat as guidelines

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

### Script runtime (proposed)

Node, bundled with esbuild into single files that ship inside the extension: no `npm install` for users.

- Same language as the frontend half of the team.
- JSON-native, built-in `fetch` for GitLab and Jira APIs.
- Mermaid's official CLI renderer is Node, which Phase 3 diagrams need.
- The HTML review page can grow into a richer viewer later.
- Cost: backend-only developers need Node installed. Python has the same problem on a smaller scale.

### Git host abstraction

- Core analysis uses local git and is host-neutral.
- One `vcs` skill with a reference file per host: GitLab via `glab` first, GitHub via `gh` later.

### Catalog

| Command | Purpose | Phase |
|---|---|---|
| `/tars [setting value]` | Show or change settings, show detected stacks and guideline layers | 1 |
| `/review [target] [--level]` | Review local changes, a branch or an MR | 1 |
| `/mr-describe [target]` | Write an MR description to the standard. Updates the MR only after confirmation | 1 |
| `/explain <path or topic>` | Standardized explanation of a module, flow or symbol | 2 |
| `/onboard` | Standardized onboarding guide for a repository | 2 |
| `/test-gaps [target]` | Untested changes and risky untested areas, with suggested tests | 2 |
| `/diagram <subject>` | Mermaid diagrams from code | 3 |
| `/design-doc`, `/adr`, `/impact` | Design docs, decision records, change-impact analysis | 3 |

### Packaging

- One extension (`tars`) in a marketplace repo to start.
- Phase 0 spike: confirm Junie's extension layout from `JetBrains/junie-extensions`, and test how much of the Claude plugin format Junie honours.

## Open questions

See the latest round in the conversation. Answers get moved into Decisions.
