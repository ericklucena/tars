# Test gaps in `tested`

**Test gaps: low 2.** The happy path of formatPrice is tested; zero, negative and fractional-cent inputs are not.

| | |
|---|---|
| Target | branch `tested` against `main` (`7f5c3d5..1a5ef03`) |
| Changes | 2 files, +10 -0 |
| Gaps | low 2 |
| Created | 2026-12-12T13:40:56-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · low · Fractional cents rounding is not tested

`src/utils/formatPrice.ts:2` · changed

`toFixed(2)` rounds the euro value, but no test checks an input that is not a whole number of cents, so the rounding direction is unverified.

**Code:**

```ts
return `${(priceCents / 100).toFixed(2)} EUR`;
```

**Existing tests:** none found that reach this code.

**Suggested tests:**

#### 1. `roundsFractionalCents`

unit · in `src/utils/formatPrice.test.ts`

Setup: none. Action: call `formatPrice(1005)` and `formatPrice(1004.4)`. Expected: `"10.05 EUR"` and `"10.04 EUR"`.

### G2 · low · Zero and negative amounts are not tested

`src/utils/formatPrice.ts:2` · changed

`formatPrice` formats every number the same way, but no test checks `0` or a negative amount, so the output for a refund or a free item is unverified.

**Code:**

```ts
return `${(priceCents / 100).toFixed(2)} EUR`;
```

**Existing tests:**

- `src/utils/formatPrice.test.ts`: covers 2500 and 5 only

**Suggested tests:**

#### 1. `formatsZeroAndNegativeAmounts`

unit · in `src/utils/formatPrice.test.ts`

Setup: none. Action: call `formatPrice(0)` and `formatPrice(-250)`. Expected: `"0.00 EUR"` and `"-2.50 EUR"`.

## Sources

Stacks: react-vite

- stack: `tars:profiles/react-vite/components.md`, `tars:profiles/react-vite/hooks.md`, `tars:profiles/react-vite/performance.md`, `tars:profiles/react-vite/security.md`, `tars:profiles/react-vite/tests.md`, `tars:profiles/react-vite/typescript.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
