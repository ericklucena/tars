# Review of `v1.0..v1.1`

**Do not merge.** A removed endpoint breaks callers, and one handler trusts its input.

| | |
|---|---|
| Target | range `v1.0..v1.1` (`1111111..3333333`) |
| Changes | 6 files, +9428 -412 |
| Level | deep |
| Findings | blocker 1 · major 1 · nit 1 |
| Verification | 3 findings dropped |
| Ticket alignment | skipped: no ticket reader is available |
| Created | 2026-12-10T14:30:05.250-03:00 · TARS 0.3.0-rc.1 · schema 1.0 |

## Findings

### F1 · blocker · Deleted endpoint is still called

`src/api/old.ts:1-30` (old) · correctness (reviewer) · confidence high · rule `project:.claude/rules/api.md`

`old.ts` served `/v1/items`; the client in `src/client.ts` still requests it, so the page fails to load.

> Never remove a public route in the same change that stops serving it.

```ts
export const items = router.get("/v1/items", listItems);
```

**Suggestion:** Keep the route until the client moves.

### F2 · major · Handler reads the id without checking it

`src/api/handlers.ts:12` · security (reviewer) · confidence medium · rule `baseline/security#injection`

The id goes straight into the path of a file read.

```ts
readFile(`data/${req.params.id}.json`)
```

**Suggestion:** Check the id against an allow-list.

```ts
const id = parseId(req.params.id);
```

### F3 · nit · File name does not match its content

`src/api/handlers.ts` · general · confidence low · rule `baseline/general`

The file exports several handlers but keeps a singular name in the docs.

```ts
export const list = …; export const create = …;
```

## Not reviewed

| File | Reason | Detail |
|---|---|---|
| `yarn.lock` | ignored | `**/*.lock` |
| `assets/logo.png` | binary |  |
| `src/big/data.ts` | too-large | 9000 lines |
| `src/late/last.ts` | not-reached | chunk 4 of 4 was not reviewed |

## Warnings

- guidelines.extra: not found: docs/old.md

## Sources

Stacks: react-vite

- project: `.claude/rules/api.md` (only `src/api/**`), `AGENTS.md`
- stack: `tars:profiles/react-vite/hooks.md`
- baseline: `tars:profiles/baseline/security.md`
