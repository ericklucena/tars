# Product

What TARS does, requirement by requirement. Requirement ids are cited by the plan and by commit
messages. How it is built: [architecture.md](architecture.md). Which tools: [stack.md](stack.md).

## Goals

| # | Goal | Slice |
|---|---|---|
| G1 | Reviews that are consistent, deep and traceable to a rule | 2 |
| G2 | Every MR gets a description that follows one standard | 3 (draft), 4 (posted) |
| G3 | Standard onboarding guides, explanations and test-gap reports | 3 |
| G4 | Architecture support: diagrams, design docs, ADRs, impact analysis | 3 (diagrams), 5 |

## Users and environment

- **Users:** the author first, then their team. Not public.
- **Agents:** Junie CLI is the main target. Claude Code is supported where the two formats overlap.
- **Systems:** GitLab, self-hosted. Jira Cloud.
- **Stacks:** language-neutral core. Bundled profiles for Java, Java with Spring Boot, Java with Jersey and
  React with Vite.
- **Operating systems:** Linux (most of the team) and macOS. Windows is not supported.
- **Requires:** Node 24 or later and `git`. `glab` only for GitLab operations.

## Voice

TARS is named after the robot in *Interstellar*, and talks like it.

- Short and direct. Findings first, no preamble, no filler, no softened bad news.
- Humor only in chat, never in files, MR descriptions or GitLab comments. Never aimed at the
  developer, never next to a blocker.
- `voice.humor` (0–100) maps to bands. The number matters only through its band:

| Range | Behaviour |
|---|---|
| 0 | No humor |
| 1–40 | At most one dry line per response, in the summary only |
| 41–75 | TARS-style remarks allowed, still never inside findings |
| 76–100 | Same as 75, and the reply starts with the warning line `Humor at <n>%. Running at 75.` |

- Honesty is not configurable.

## Functional requirements

### Core (C)

| ID | Requirement |
|---|---|
| C1 | Detect the project's stacks from marker files. A repo can match several stacks. `stacks` in config overrides detection. |
| C2 | Resolve guidelines in three layers: project, then stack profile, then baseline. Higher layers win. Every output records the sources it used. |
| C3 | Read config from `$XDG_CONFIG_HOME/tars/config.yml` (default `~/.config/tars/config.yml`) and `<project>/.tars/config.yml`, the project file winning. Every key has a default. Invalid config produces a clear error naming the key. |
| C4 | Apply the voice rules above. |
| C5 | Write generated output to `.tars/<type>/<timestamp>-<slug>.<ext>`. On first write, create `.tars/.gitignore` that ignores everything in `.tars/`, leaving the project's own `.gitignore` untouched. |
| C6 | Resolve a target from: working tree (staged and unstaged), current branch against its base, an MR by number or URL, or a commit range. Detect the default base branch. |
| C7 | `/tars status` shows the config in effect, detected stacks and guideline layers, and `/tars humor 60` changes a setting. |
| C8 | `/tars` is the entry point. With no text or `help` it lists the commands; a setting or `status` goes to the config; text that fits one command runs it, after the line `Routing to <command>.`; text that fits two asks which one; text that fits none is answered in TARS's voice. It writes nothing itself. |

### Git host (V)

| ID | Requirement |
|---|---|
| V1 | One adapter defines the host operations: fetch MR, fetch diff refs, update description, post note, post inline discussion. |
| V2 | GitLab adapter uses `glab`, works with self-hosted instances via `vcs.url`. |
| V3 | Nothing is written to GitLab without showing a preview and getting explicit confirmation. |
| V4 | Without `glab` or authentication, local-only work still runs. TARS says what is missing and how to fix it. |

### Issue tracker (T)

| ID | Requirement |
|---|---|
| T1 | Extract the ticket key using `tracker.keyPattern`: from the start of the branch name or of one of its `/`-separated parts, then from commit subjects. |
| T2 | Build the ticket link from `tracker.baseUrl`. |
| T3 | Read the ticket's summary, description, status, type and labels, and the acceptance criteria from the field named by `tracker.acceptanceField` when set, from Jira Cloud's REST API through the `ticket` script, with a read-only scoped API token (`read:jira-work`) that the user stores in a credentials file. Optional: every command works without it. Design in [architecture.md](architecture.md#ticket-reading); built in slice 5. |
| T4 | The model never receives the token. The user creates the credentials file themselves, following the documented setup; no skill reads, writes or prints it, and the `ticket` script never prints it. |

### Review (R)

| ID | Requirement |
|---|---|
| R1 | Three levels. `quick`: one pass, blockers and majors only. `standard` (default): full checklist, a verification pass and ticket alignment. `deep`: five parallel specialists (correctness, security, performance, maintainability, tests), verification pass, ticket alignment. |
| R2 | Output is JSON in a versioned review schema. A script validates it before rendering. Invalid output gets one repair attempt, then fails clearly. |
| R3 | Severities are `blocker`, `major`, `minor`, `nit`, each with a fixed written definition ([below](#severities-and-confidence)). |
| R4 | Every finding has a location, evidence from the code, a [confidence level](#severities-and-confidence) and a rule reference ([format](architecture.md#profile-rules); `baseline/general` when no rule applies). |
| R5 | The verification pass drops findings it cannot back up with the code. The review records how many were dropped. |
| R6 | Renderers: `chat`, `md`, `html` (a file to open in a browser; TARS opens nothing), `gitlab` (summary note plus inline discussions; findings without a valid diff position go in the summary). |
| R7 | Respect `review.ignore`. Large diffs are split by file or area. Anything not reviewed is listed in the output, never skipped silently. |
| R8 | Posting to GitLab is idempotent: re-running on the same MR updates TARS's earlier comments instead of duplicating them. |
| R9 | At `standard` and `deep`, check the change against the ticket's acceptance criteria when the ticket was read (T3); otherwise record that the check was skipped and why. At `standard` a branch with no ticket key, or no Jira credentials, records nothing and says nothing, so a project that does not use Jira sees no change. `quick` never reads the ticket. |
| R10 | `/tars-fix <id>` fixes one finding of a saved review. It checks the finding against the code, shows the change and edits only after a yes (N2). It never commits, switches branch or changes the saved review. |

### Severities and confidence

Fixed definitions (R3, R4). The review skill quotes them.

| Severity | Meaning |
|---|---|
| `blocker` | Must not merge. Wrong behaviour on a normal path, data loss or corruption, a security hole, a broken build or failing tests, or a broken public contract with no migration. |
| `major` | Fix before merging. Wrong behaviour on a reachable edge case, an error that is swallowed or hidden, cost that grows with input on a hot path, risky new behaviour without tests, or a design choice that is expensive to undo. |
| `minor` | Worth fixing; fine to merge without it. Readability, naming, small duplication, local structure, low-risk test gaps. |
| `nit` | Taste that tooling does not catch. Never the reason a change waits. |

A rule's `Severity` is the usual one. A finding moves **up** when the impact here is worse
(reachable from untrusted input, hot path, data at stake) and **down** when it is contained (test
code, a path nothing reaches yet, behind a flag); its `detail` then says why.

| Confidence | Meaning |
|---|---|
| `high` | The code in the diff shows it; no assumption needed. |
| `medium` | It rests on code outside the diff that was read, or on a stated assumption. |
| `low` | Plausible, not confirmed from the code. |

`quick` reports blockers and majors at `high` or `medium` confidence. `standard` reports every
severity; its verification pass confirms each `low` suspicion at `high` or `medium` or drops
it, so neither level saves a `low` finding. `deep` is the same: its specialists may note a `low`
suspicion, the verification pass settles it, and no level saves one.

### MR description (M)

| ID | Requirement |
|---|---|
| M1 | Follow the TARS standard in one of two forms, chosen by the script. A small change (at most 100 changed lines in at most 3 files, not counting ignored or binary files, with nothing beyond a summary, an approach and its testing) gets the short form: Summary, How it was tested, Risk and rollback in one line. Any other change gets the full form: Summary, Approach, Reviewer guide, How it was tested, Risk and rollback always; Known issues, Migrations and deployment notes (which may carry a diagram of the tables a migration changes) and Screenshots only when relevant, and Changes folded under the approach, which may carry one diagram, or a before and after when the change restructures a flow. The ticket is a line in the summary, with the ticket's title when it was read. No "N/A" sections. |
| M2 | Title follows `mr.titleFormat`, default `{key} {type}: {summary}`, type from `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `perf`. With no ticket key, `{key}` and the brackets around it are left out. |
| M3 | Inputs: diff, commits, ticket key, the ticket when it was read (T3; it counts as knowing the reason, so the skill asks less), and the latest review JSON for the same commits if one exists (never for the working tree). What it left open (blockers and majors) is told in chat and turned into reviewer-guide points; its findings and counts are not printed in the description. |
| M4 | "How it was tested" is based on evidence (changed tests, test commands in commits). When there is none, the description says so. |
| M5 | Save the draft to `.tars/mr/`. Updating the MR follows V3. When the MR already has a description, ask whether to replace it or merge with it. |

### Explanations, guides, test gaps and architecture (E, O, TG, D, A)

| ID | Requirement |
|---|---|
| E1 | `/tars-explain <path or topic>` produces an explanation in a fixed structure: purpose, entry points, flow, dependencies, gotchas. The five sections are always there; with no dependencies or gotchas, a fixed sentence says so. |
| O1 | `/tars-onboard` produces a repository guide in a fixed structure: what it does, how to run, how to test, architecture overview (with a component diagram), conventions, where to start. The six sections are always there; an empty one says so with a fixed sentence. The guide covers the whole project, whatever text follows the command. |
| B1 | `/tars-grill <topic>` interviews the user, one question at a time, to brainstorm or plan a change. It reads the code before asking and never asks what the code answers, and it ends with decisions, set-aside options, open questions, risks and next steps. The summary is shown in chat when it fits (24 lines) and saved to `.tars/brainstorm/` when it is longer or the user asks. A run that cannot ask lists its questions as open. |
| TG1 | `/tars-test-gaps [target]` lists changed or risky code without tests, ranked by risk, with suggested test cases in the stack's test style. |
| D1 | `/tars-diagram <subject>` produces Mermaid source (sequence, component, C4, ER). A component diagram is a Mermaid flowchart; C4 is drawn at the context, container and component levels. TARS renders no images: GitLab displays Mermaid, and the JetBrains IDEs do once the Mermaid plugin is installed (it is off by default). The diagram is saved under `.tars/diagrams/` as Markdown, Mermaid source and JSON, and a small one is also shown in the chat. |
| A1 | `/design-doc`, `/adr` and `/impact` produce documents in fixed templates, grounded in the actual code. |

### Risk in a test-gap report

A test-gap report (TG1) is ranked by risk, not by the review's severities: it has no blockers, and
a review's `tests` finding and a gap may name the same code. The `/tars-test-gaps` skill quotes
these definitions.

| Risk | Meaning |
|---|---|
| `high` | A failure here would be wrong behaviour on a normal path, lost or corrupted data, a security hole or money, and no test reaches it. |
| `medium` | A reachable edge case or error path with no test, or tests that reach the code but miss the changed branch. |
| `low` | Simple or contained code (mapping, logging, a guard nothing reaches yet), or code a test reaches only indirectly. |

## Non-functional requirements

| ID | Requirement |
|---|---|
| N1 | **Consistency.** Measured by the evaluation suite ([testing.md](testing.md)). Initial targets: the same blockers in at least 4 of 5 runs on the same input; `standard` finds at least 70% of seeded blockers and majors, `deep` at least 80%. Tuned after slice 2. |
| N2 | **Safety.** TARS writes only inside `.tars/`. Writing anywhere else, or to GitLab or Jira, needs confirmation. |
| N3 | **Secrets.** No tokens in config or output. Authentication belongs to `glab`, and to the Jira credentials file that only the `ticket` script reads. |
| N4 | **Install.** Scripts ship pre-built. Nothing to install beyond Node, and `glab` for GitLab features. |
| N5 | **Portability.** Works in Junie CLI. Works in Claude Code where formats overlap. Differences are documented. |
| N6 | **Cost.** Rendering is done by scripts, not the model. `quick` stays cheap enough to run on every change. |
| N7 | **Privacy.** Code goes only to the agent's own model and to the configured GitLab and Jira. |
| N8 | **Versioning.** The extension follows semantic versioning. Schemas carry their own version. |
| N9 | **Brevity.** Chat summaries fit on one screen. Files carry only the sections that apply. |

## Out of scope

- Approving or merging MRs.
- CI pipeline integration.
- GitHub support (the adapter allows it later).
- Public marketplace publication.
