# TARS documentation

## You want to…

| You want to… | Read |
|---|---|
| Use TARS: install, commands, configuration | [../README.md](../README.md) |
| Know what TARS does and must do | [guidelines/product.md](guidelines/product.md) |
| Understand how it is built | [guidelines/architecture.md](guidelines/architecture.md) |
| Know which tools are used and why | [guidelines/stack.md](guidelines/stack.md) |
| Know how it is tested | [guidelines/testing.md](guidelines/testing.md) |
| Know the Junie and Claude Code extension formats | [guidelines/extension-format.md](guidelines/extension-format.md) |
| See every configuration key with its options | [config.example.yml](config.example.yml) |
| Set up, check a change or release | [development.md](development.md) |
| See what is next | [plan.md](plan.md) |
| See what is done | [plan-history.md](plan-history.md) |
| Find the files for an area | [agent-index.md](agent-index.md) |
| Know how the design was reached | [archive/brainstorm.md](archive/brainstorm.md) (a record; it decides nothing) |

## Guidelines

The guidelines are the source of truth. Each page settles one thing:

| Page | Settles |
|---|---|
| [product.md](guidelines/product.md) | Goals, requirements with ids, voice, what is out of scope |
| [architecture.md](guidelines/architecture.md) | Parts, dependency rules, guideline resolution, config, the `.tars/` folder, repository layout |
| [stack.md](guidelines/stack.md) | Tools and versions, TypeScript rules, what is not used |
| [testing.md](guidelines/testing.md) | Test layers, test vectors, CI, release checks |
| [extension-format.md](guidelines/extension-format.md) | Extension layout, manifests, components, script calls and compatibility for Junie and Claude Code |

Above them, the Junie and Claude Code extension formats win. See
[AGENTS.md](../AGENTS.md#where-things-are-decided).

## What to update when

| When you… | Update |
|---|---|
| Add or change a command, or a setting users see | `../README.md` (the user guide), in the same change |
| Change behaviour or add a requirement | `guidelines/product.md`, in the same change |
| Add or move a folder, entry point or area | `agent-index.md` |
| Change structure or data flow | `guidelines/architecture.md` |
| Add or change an npm script | `development.md` |
| Add a document | a row in this page |
| Finish a slice | move it from `plan.md` to `plan-history.md` |
