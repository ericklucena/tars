# Test gaps in `tested`

**Test gaps: medium 1.** Fractional-cent rounding is untested.

| | |
|---|---|
| Target | branch `tested` against `main` (`7f5c3d5..1a5ef03`) |
| Changes | 2 files, +10 -0 |
| Gaps | medium 1 |
| Created | 2026-12-12T13:45:21-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · medium · Fractional-cent amounts are rounded correctly

`src/utils/formatPrice.ts:2` · changed

The function accepts any number of cents, but existing tests cover only integer-cent inputs; rounding at a fractional-cent boundary is unverified.

**Code:**

```ts
return `${(priceCents / 100).toFixed(2)} EUR`;
```

**Existing tests:**

- `src/utils/formatPrice.test.ts`: covers positive integer-cent values only

**Suggested tests:**

#### 1. `roundsFractionalCentAmounts`

unit · in `src/utils/formatPrice.test.ts`

Call `formatPrice` with 0.5 cents. It returns `0.01 EUR` after rounding to two decimal places.

## Sources

Stacks: react-vite

- stack: `tars:profiles/react-vite/components.md`, `tars:profiles/react-vite/hooks.md`, `tars:profiles/react-vite/performance.md`, `tars:profiles/react-vite/security.md`, `tars:profiles/react-vite/tests.md`, `tars:profiles/react-vite/typescript.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
