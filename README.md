# TARS

**TARS Ain't Regular Skills.** An extension for [Junie](https://junie.jetbrains.com) and
[Claude Code](https://code.claude.com) that makes code reviews, merge request descriptions,
test-gap reports, diagrams, explanations, onboarding guides and brainstorming consistent and
direct: the same structure every time, grounded in your code, with every claim pointing at a file.

TARS is named after the robot in *Interstellar* and talks like it: short, honest, a little dry.
You choose how dry ([Voice](#voice)).

## What it does

| Command | What you get | Saved to |
|---|---|---|
| [`/tars`](#tars-the-entry-point-settings-and-status) | The list of commands; picks the command for what you ask; shows the settings, stacks and guidelines in effect; changes a setting | `.tars/config.yml` or your personal config |
| [`/tars-review`](#review-your-changes) | A review of your change against your project's guidelines, each finding backed by code and a rule | `.tars/reviews/` |
| [`/tars-mr-describe`](#merge-request-description) | A merge request description in one standard structure | `.tars/mr/` |
| [`/tars-test-gaps`](#test-gaps) | Changed or risky code no test reaches, ranked by risk, with the tests to write | `.tars/test-gaps/` |
| [`/tars-diagram`](#diagrams) | A Mermaid diagram (sequence, component, C4 or ER) drawn from the code | `.tars/diagrams/` |
| [`/tars-explain`](#explain-code) | An explanation of a path or topic: purpose, entry points, flow, dependencies, gotchas | `.tars/explain/` |
| [`/tars-onboard`](#onboarding-guide) | A guide to the whole repository for someone new | `.tars/onboarding/` |
| [`/tars-fix`](#fix-a-finding) | A fix for one review finding, shown before anything is edited | your code, after a yes |
| [`/tars-grill`](#brainstorm-with-an-interview) | An interview that sharpens an idea or a plan, ending in decisions, open questions and next steps | chat; `.tars/brainstorm/` when long |

Everything works on a local repository. Nothing is sent to a merge request or a ticket tracker.
Jira is read only, and optional ([Tickets from Jira](#tickets-from-jira)); GitLab features are
planned, not available yet ([Limits](#limits)).

## Requirements

- Node 24 or later and `git`.
- Junie CLI or Claude Code. Tested with Junie CLI 26.12.1 and Claude Code 2.1.346.
- macOS or Linux. Windows is not supported.

## Install

**Claude Code:**

    claude plugin marketplace add <repository URL>
    claude plugin install tars@tars

**Junie:** run `/extensions marketplace add <repository URL>`, then `/extensions install tars` and
choose user scope.

The URL is the full clone URL, `https://<host>/<owner>/tars.git` or `git@<host>:<owner>/tars.git`.
To update in Claude Code: `claude plugin marketplace update tars`, then
`claude plugin update tars@tars`. In Junie, a git marketplace updates only through `/extensions`.

Then run `/tars`. It lists the commands; `/tars status` shows what TARS found in your project.

### Calling a command

Every command in the table above is a skill, called by its name; only `/tars` is a command file.

| | Junie | Claude Code |
|---|---|---|
| Form | `/tars-review quick branch` | `/tars:tars-review quick branch` |
| With no text | Junie IDE runs it. Junie CLI does not run a call typed with nothing after it: add any word (`/tars help`) | Works |

Every command takes free text, so the examples below show what to type after the command's name.
In Junie you can also ask for a skill in words: `Use the tars-review skill: quick branch`.

## Your first five minutes

```
/tars                      the commands; /tars status shows settings, stacks, guidelines
/tars-review quick         a fast review of your uncommitted work, or your branch
/tars-mr-describe          a merge request description for your branch
/tars-onboard              a guide to the repository
```

## Set it up

TARS works with no configuration. Two settings are worth a minute, and the first one is the same for
every project, so it goes in your personal file. Create `~/.config/tars/config.yml` (or
`$XDG_CONFIG_HOME/tars/config.yml`); [Configuration](#configuration) has the rest.

**1. How reviews run and show up.**

```yaml
review:
  defaultLevel: standard   # quick | standard | deep: used when you type /tars-review alone
  renderers: [chat, md, html]
  open: html               # none | md | html: opened in your default app when a review is saved
```

- `defaultLevel` is the level of a bare `/tars-review`. `quick` is one cheap pass; `standard` adds
  the full checklist and a verification pass; `deep` runs five specialists. A level you type
  (`/tars-review deep`) always wins ([Review your changes](#review-your-changes)).
  You can also set it by saying it: `/tars level deep`.
- `open` opens the saved review file when the review ends. The file must be one of your
  `renderers`, so `open: html` needs `html` in the list; otherwise nothing opens and the reply says
  so. The default, `none`, opens nothing.

**2. Jira, if your team uses it.** Reading a ticket lets a review check the change against it and
lets a merge request description carry the ticket's title and reason. It needs a credentials file
that only the ticket script reads, and, in the project's `.tars/config.yml`, three optional keys:

```yaml
tracker:
  baseUrl: https://your-site.atlassian.net   # makes ticket keys links
  keyPattern: "[A-Z][A-Z0-9]+-\\d+"             # only if your keys look different
  acceptanceField: customfield_10122         # only if criteria live in their own field
```

The steps for the token, the cloud id and the credentials file are in
[Tickets from Jira](#tickets-from-jira). Finish with `/tars status`: its `Tickets:` line says
whether TARS can read tickets.

## `/tars`: the entry point, settings and status

`/tars` with no text (in Junie CLI, `/tars help`) lists the commands. `/tars <what you want>` picks the
command for you and says which one (`Routing to /tars-review.`): `/tars review my branch`,
`/tars how does login work`, `/tars draw the data model`. A request that fits two commands asks
which you mean; one that fits none is answered in TARS's voice.

`/tars status` shows the TARS version and project root, every setting with
where it came from, the stacks detected and why, the guideline files in effect, the ticket key
found in your branch name, and whether tickets can be read from Jira
([Tickets from Jira](#tickets-from-jira)).

Change a setting by saying it:

```
/tars humor 60
/tars level deep
/tars reset humor
/tars humor 0 for the project
```

A setting such as `voice.humor` is a taste, so it goes in your personal file. Team settings go in
the project's `.tars/config.yml`, and say `for the project` to write there. TARS asks before it
writes your personal file, and says if another file overrides the new value. See
[Configuration](#configuration).

## Targets: what a command looks at

`/tars-review`, `/tars-mr-describe` and `/tars-test-gaps` work on a change. Say which one:

| You type | The change is |
|---|---|
| `worktree` (or `uncommitted`, `staged`) | your working tree, staged and unstaged |
| `branch` | your current branch against its base |
| `main..HEAD`, `HEAD~3..`, `abc1234` | that range or revision |
| `against develop` (or `base`, `vs`) | with `branch`: compare to this base instead of the detected one |
| nothing | `/tars-review` and `/tars-test-gaps` use your working tree when it has changes, otherwise your branch. `/tars-mr-describe` uses your branch |

TARS detects your default base branch. A merge request number or link (`!482`) is not available
yet; use the branch.

## Review your changes

```
/tars-review                       the default level, on what you changed
/tars-review quick branch          one pass: blockers and majors only
/tars-review deep branch against develop
```

| Level | What it does |
|---|---|
| `quick` | One pass. Reports blockers and majors. Cheap enough to run on every change |
| `standard` (default) | The full checklist and a verification pass |
| `deep` | Five specialists in parallel (correctness, security, performance, maintainability, tests), then a verification pass |

The verification pass drops findings it cannot back up with the code, and the review says how many
it dropped. A change too large to read in one go is split by file or area, and anything left out is
listed as not reviewed, never skipped silently.

**What a finding looks like.** Every finding has a severity, a location, evidence from the code, a
confidence level and the rule it breaks.

| Severity | Meaning |
|---|---|
| `blocker` | Must not merge: wrong behaviour on a normal path, data loss, a security hole, a broken build or contract |
| `major` | Fix before merging: a reachable edge case, a swallowed error, a risky change without tests |
| `minor` | Worth fixing; fine to merge without it |
| `nit` | Taste that tooling does not catch. Never the reason a change waits |

A finding cites its rule as `baseline/security#injection` or `project:<id>` with the sentence it
relied on, and `baseline/general` when no rule applies.

**Output.** A summary in chat, and files in `.tars/reviews/`: a validated `.json`, a `.md` and,
if you add `html` to `review.renderers`, an `.html` page to open in a browser. TARS opens a file
only when `review.open` names it. Files named `<timestamp>-<target>.<ext>`.

Files matching `review.ignore` (by default generated code, lock files and `dist`) are left out.

## Fix a finding

```
/tars-fix F2
/tars-fix F2 keep the public signature
```

The id comes from the review. TARS takes the newest saved review (or the one you name), checks
that the finding still holds, shows the change as a diff with the test command it will run, and
asks `Apply this change?`. It edits nothing before a yes and never commits. The saved review stays
as it was: run `/tars-review` again to see what is left.

## Merge request description

```
/tars-mr-describe
/tars-mr-describe branch against develop
/tars-mr-describe the payment retry was added because of incident 4471
```

Text that is not a target is your note about the change, used as context.

A small change (at most 100 changed lines in at most 3 files, not counting binary files and files
that `review.ignore` skips) gets a short description: **Summary**, **How it was tested** and **Risk
and rollback**. Anything larger gets the full one: **Summary, Approach, Reviewer guide, How it was
tested** and **Risk and rollback**, with **Known issues**, **Migrations and deployment notes** and
**Screenshots** only when they matter and the list of changes folded under the approach; there are
no "N/A" sections. The approach says how the change works and why it was built that way; the
reviewer guide gives a reading order, the files that can be skipped and the questions the author
wants a second opinion on. The ticket is a line at the top of the summary, with its title when TARS could read it from Jira, and a readable ticket that says why the change exists saves TARS the question about the reason. A change that reshapes a
flow or a component can get a diagram in the approach, with a before and after when it restructures
one, and a migration that changes tables or their relations can get a diagram of them in the
deployment notes. When nothing says why the change was made, TARS asks you once; `no questions`
skips it. The title follows `mr.titleFormat` (`{key} {type}: {summary}` by default, with the type
one of `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `perf`). "How it was tested" rests on
evidence: changed tests and test commands in your commits, and it says so when there is none. If you
reviewed the same commits with `/tars-review`, what the review left open becomes reviewer-guide
points.

The ticket key is read from your branch name, then your commit subjects, using
`tracker.keyPattern`; with `tracker.baseUrl` set it becomes a link.

**Output.** `.tars/mr/`, ready to paste. TARS does not post it anywhere.

## Test gaps

```
/tars-test-gaps
/tars-test-gaps branch
/tars-test-gaps branch the payment flow
```

Text after the target is a focus: code to look at first.

You get changed or risky code that no test reaches, ranked by risk, each with the tests to write.
The suggested tests follow your project's own framework, file placement and naming, copied from the
tests next to the code.

| Risk | Meaning |
|---|---|
| `high` | A failure would be wrong behaviour on a normal path, lost data, a security hole or money, and no test reaches it |
| `medium` | A reachable edge case or error path with no test, or tests that miss the changed branch |
| `low` | Simple or contained code, or code a test reaches only indirectly |

**Output.** `.tars/test-gaps/`.

## Diagrams

```
/tars-diagram how login works
/tars-diagram sequence adding an item to the cart
/tars-diagram component src/billing
/tars-diagram c4 context
/tars-diagram er
```

| Kind | Draws |
|---|---|
| `sequence` | a flow or call chain ("how … works") |
| `component` | a folder, a module or the project |
| `c4` (then `context`, `container` or `component`; default `container`) | the system and its neighbours |
| `er` | the data model: tables, fields, relations |

With no kind, TARS picks one from what you ask. Every part of a diagram is something in the code,
named as the code names it, with the file and lines where it is. A diagram that would be too big is
cut to what you asked about, and says what it left out.

**Output.** `.tars/diagrams/`: a `.md` with the diagram and where each part is in the code, a `.mmd`
with the Mermaid source alone, and a `.json`. A small diagram is also shown in chat. TARS renders no
images: GitLab displays Mermaid, and the JetBrains IDEs do once the Mermaid plugin is installed (off
by default).

## Explain code

```
/tars-explain src/cart
/tars-explain how adding an item to the cart works
```

An explanation always has five sections: **Purpose, Entry points, Flow** (with a sequence diagram),
**Dependencies** and **Gotchas**. When there are no dependencies or no gotchas, a fixed sentence says
so; TARS lists a gotcha only when the code shows it. It needs a path or a topic; with none it asks
for one.

**Output.** `.tars/explain/`.

## Onboarding guide

```
/tars-onboard
```

A guide to the whole repository, whatever you type after the command, in six fixed sections: **What
it does, How to run, How to test, Architecture** (with a component diagram), **Conventions** and
**Where to start**. A command is listed only if your project writes it down or its build tool runs
it by convention, and is cited at the file; a convention comes from your own guideline files or from
a pattern the code keeps. When it finds none, a section says so.

**Output.** `.tars/onboarding/`.

## Brainstorm with an interview

```
/tars-grill add coupon codes to checkout
/tars-grill we want to move billing to a queue
```

TARS reads the code first and then interviews you, one question at a time, with a recommended
answer for each. It never asks what the code already answers: it tells you what it found, with file
and lines, and asks whether that still holds. It pushes back once on a vague answer, asks at most 12
questions, and stops when you say `enough`, `done` or `summarize`.

It ends with a summary: **Goal, Decisions, Rejected, Open questions, Risks, Next steps**. A summary
that fits in chat stays in chat. A longer one is saved to `.tars/brainstorm/`, and so is any summary
when you say `save it`.

A run that cannot ask questions (a one-shot run, for example) asks the first question in chat and
stops. Add `just summarize` to the text to get a summary with the questions listed as open, each
with a recommended answer.

## Tickets from Jira

TARS can read one Jira Cloud ticket: its summary, description, status, type and labels, and the
field that holds its acceptance criteria when you name it (below). It does not read comments or
attachments. Reading is optional, and every command works without it. A
`standard` or `deep` review compares the change with the ticket and lists where it differs; a
project with no Jira credentials, or a branch with no ticket key, sees nothing new at `standard`.
Merge request descriptions use it too: the ticket's title in the ticket line, and its text as a source of the reason. `/tars status` tells you whether tickets can
be read.

TARS reads the ticket with a small script and an API token that only the script sees. The model
gets the ticket, never the token. Set it up once, by hand:

1. Create an API token with the scope `read:jira-work` and no other, at
   [Atlassian's API tokens page](https://support.atlassian.com/atlassian-account/docs/manage-api-tokens-for-your-atlassian-account/).
   A token lives at most a year.
2. Find your site's cloud id, a UUID. Open `https://<your-site>.atlassian.net/_edge/tenant_info` and
   copy the `cloudId`. It does not answer on every site; if it does not answer on yours, ask your
   Jira admin for the site's cloud id.
3. Write the credentials file, in bash or zsh. `read -rs` neither shows the token nor puts it in
   your shell history:

       umask 077; mkdir -p ~/.config/tars
       read -rs T; printf '{"email":"you@example.com","token":"%s","cloudId":"<cloud id>"}\n' "$T" > ~/.config/tars/jira-credentials.json

   The file is `jira-credentials.json` in `$XDG_CONFIG_HOME/tars/` when that is set, and
   `~/.config/tars/` otherwise. It holds `email`, `token` and `cloudId`, and nothing else. TARS
   refuses it when other users can read it: run `chmod 600` on it.
4. Run `/tars status`. The `Tickets:` line says whether the file was found and is valid. It cannot
   say whether Jira accepts the token; that is checked when a ticket is read.

The ticket key comes from your branch name or your commits, as in
[Merge request description](#merge-request-description), and `tracker.baseUrl` is only the link.

**Acceptance criteria.** Writers keep them in the description or in a separate field, and often
split them. The review reads the description whatever you set. If your Jira has an "Acceptance
Criteria" field, name it in `.tars/config.yml` and the review compares the change with it as well:

    tracker:
      acceptanceField: customfield_10122

Find the id in the JSON that `https://<your-site>.atlassian.net/rest/api/3/field` returns (the
`id` of the entry whose `name` is your field's), signed in as yourself in a browser. Leave it
unset when your tickets keep criteria in the description.

**Keep the model away from the file.** TARS never reads the credentials file and no skill prints
it. You can also tell your tool not to let the model read it. In Claude Code, add this to
`~/.claude/settings.json`, with the path changed if you set `XDG_CONFIG_HOME`:

    { "permissions": { "deny": ["Read(~/.config/tars/jira-credentials.json)"] } }

That stops the model's file reads and `cat`, not code the model runs, such as `node -e`. Junie has
no deny rule, only `ask`. A token with the `read:jira-work` scope only, from a Jira user who sees
only the projects you need, limits the harm if the file is ever read. A ticket's text reaches the
model as data. Two low-cost models did not follow an instruction hidden in it, in one run each;
that is not a guarantee.

## Where TARS writes

TARS writes only inside `.tars/` in your project, and asks before writing anywhere else.

```
.tars/
  config.yml        project settings
  guidelines/       your own guideline files for TARS, optional
  reviews/  mr/  test-gaps/  diagrams/  explain/  onboarding/  brainstorm/  tickets/
  drafts/           work in progress, removed once a command has saved its output
  .gitignore        written by TARS; ignores everything in .tars/, itself included
```

Output files are named `<timestamp>-<what>.<ext>`, for example
`.tars/reviews/2026-12-12T14-30-05-feature-login.md`. They stay on your machine unless you move
them. TARS leaves your own `.gitignore` alone.

Nothing in `.tars/` shows up in `git status`. To share the settings and your guidelines with your
team, replace the contents of `.tars/.gitignore` with this and commit the files. TARS never
rewrites it.

```gitignore
*
!/.gitignore
!/config.yml
!/guidelines/
!/guidelines/**
```

In Junie, the reply to a command is sometimes Junie's own summary instead of the block TARS
prepared. The saved file is complete either way; open it from `.tars/`.

## Guidelines: what TARS reviews against

A review, a test-gap report and a few other commands are judged against guidelines, in three layers.
A higher layer wins over a lower one.

1. **Your project's own files,** in this order: `.tars/guidelines/*.md`, the paths in
   `guidelines.extra`, `AGENTS.md` and Junie's `.junie/` files, `CLAUDE.md` and `.claude/rules/`
   (and the files they import with `@path`), `CONTRIBUTING.md`, `README.md`. TARS reads both tools'
   files whichever one you run, so a team using both gets the same review. A `.claude/rules` file
   with `paths` applies only to changed files that match.
2. **The bundled profile of each stack** it detects from marker files such as `pom.xml` and
   `package.json`: `java`, `java-spring`, `java-jersey` and `react-vite`. A repository can match
   several. Set `stacks` in the config to list them yourself.
3. **The baseline:** language-neutral rules for correctness, security, performance,
   maintainability and tests.

`/tars` shows which files are in effect. To make TARS follow a document of yours, put it in
`.tars/guidelines/` or list it under `guidelines.extra`.

## Configuration

Two files, merged. The project file wins.

- **Personal:** `~/.config/tars/config.yml` (or `$XDG_CONFIG_HOME/tars/config.yml`).
- **Project:** `.tars/config.yml`, local unless you [commit it](#where-tars-writes).

Every key is optional. Unknown keys are errors, and there are no secrets in these files. You can
edit them by hand or with `/tars`.

| Key | Allowed | Default |
|---|---|---|
| `voice.humor` | 0–100 | `30` |
| `review.defaultLevel` | `quick`, `standard`, `deep` | `standard` |
| `review.renderers` | list of `chat`, `md`, `html` | `[chat, md]` |
| `review.open` | `none`, `md`, `html` | `none` |
| `review.ignore` | list of globs | `**/generated/**`, `**/*.lock`, `**/dist/**` |
| `stacks` | `auto`, or a list of profile names | `auto` |
| `guidelines.extra` | list of paths from the project root | none |
| `tracker.baseUrl` | URL of your Jira, for ticket links | unset |
| `tracker.keyPattern` | a regular expression | `[A-Z][A-Z0-9]+-\d+` |
| `tracker.acceptanceField` | id of the Jira field with the acceptance criteria, such as `customfield_10122` | unset |
| `mr.titleFormat` | text with `{key}`, `{type}`, `{summary}` | `{key} {type}: {summary}` |

An invalid file stops a command with a message naming the file, the line and the key.

[docs/config.example.yml](docs/config.example.yml) lists every key at its default, with the
options in comments. The short example below shows a typical file.

```yaml
voice:
  humor: 30
review:
  defaultLevel: standard
  open: none
  ignore: ["**/generated/**", "**/*.lock", "**/dist/**"]
guidelines:
  extra: [docs/architecture.md]
tracker:
  baseUrl: https://example.atlassian.net
mr:
  titleFormat: "{key} {type}: {summary}"
```

## Voice

Humor shows only in chat, never in a file, a merge request description or a comment, never aimed at
you, and never next to a blocker. Honesty is not configurable.

| `voice.humor` | Behaviour |
|---|---|
| 0 | No humor |
| 1–40 | At most one dry line per reply, in the summary only |
| 41–75 | TARS-style remarks allowed, still never inside findings |
| 76–100 | As 75, and the reply opens with `Humor at <n>%. Running at 75.` |

## Limits

- **No GitLab yet.** Reviews, merge request descriptions and test
  gaps work on your local change. Posting to a merge request, reading one by number and the
  `gitlab` renderer are planned. TARS does not approve or merge anything.
- **Models vary.** The structure, the checks and the saved files come from scripts, so they are the
  same every run. What the model finds and how it words it can still differ between runs and
  between Junie and Claude Code, more so at `quick`.
- **Junie CLI needs text after a command.** `/tars` alone does nothing there; `/tars status` works.
- **Your code goes only to the model your agent uses.**

## Troubleshooting

| You see | Do |
|---|---|
| `TARS can't use its config:` and some lines | Fix the file at the line named, or reset the key: `/tars reset <key>` |
| `Nothing to review: … has no changes.` | Name a target: `/tars-review branch`, or commit or stage your change |
| A warning about a guideline file | `/tars` lists every file TARS read; the warning names the one it could not use |
| A command does nothing in Junie CLI | Type some text after it |

## Development

To try your changes from a clone, add the repository folder as a local marketplace instead of the
URL: in Claude Code `claude plugin marketplace add <repository folder>`, in Junie `/extensions`,
Marketplaces. A local marketplace refreshes when Junie starts. For one Claude Code session without
installing: `claude --plugin-dir <repository folder>/extensions/tars`.

Setting up, running the checks, the evaluation suite and how work is planned are in
[docs/development.md](docs/development.md). What TARS must do and how it is built are in the
[guidelines](docs/guidelines/product.md); [docs/README.md](docs/README.md) is the index of all the
documentation, and [AGENTS.md](AGENTS.md) is the guide for coding agents working on this repository.

## License

[MIT](LICENSE). The bundled scripts include third-party packages; their notices are in
[extensions/tars/THIRD-PARTY-NOTICES.md](extensions/tars/THIRD-PARTY-NOTICES.md).
