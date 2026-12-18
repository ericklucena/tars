# Review of `v1.0..v1.1`

**Do not merge.** A removed endpoint breaks callers, and one handler trusts its input.

| | |
|---|---|
| Target | range `v1.0..v1.1` (`1111111..3333333`) |
| Changes | 6 files, +9428 -412 |
| Level | deep |
| Findings | blocker 1 · major 1 · nit 1 |
| Verification | 3 findings dropped |
| Ticket alignment | checked against ABC-123: 3 mismatches, 4 criteria |
| Created | 2026-12-10T14:30:05.250-03:00 · TARS 0.3.0-rc.1 · schema 1.3 |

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

## Ticket alignment

**[ABC-123](https://example.invalid/browse/ABC-123)** Add discount code at checkout

Compared with:

- A valid code reduces the order total
- An invalid code shows an error and keeps the total
- A code can be used once per order
- The code is shown on the order summary

### M1 · unmet · A used code can be applied again

Criterion: "A code can be used once per order" · Location: `src/main/Checkout.java:40-44`

`apply` never records that the code was used, so the same code reduces the total twice in one order.

### M2 · partial · The summary shows the code but not the amount

Criterion: "The code is shown on the order summary"

The order summary lists the code only; the reduction is missing.

### M3 · beyond · Free shipping above 100 was added

Location: `src/main/Shipping.java`

The ticket does not ask for it. It changes totals for orders with no code.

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
