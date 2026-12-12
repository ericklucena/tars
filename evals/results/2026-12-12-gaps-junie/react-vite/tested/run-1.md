# Test gaps in `tested`

**Test gaps: low 1.** Zero and negative cent values are not covered.

| | |
|---|---|
| Target | branch `tested` against `main` (`7f5c3d5..1a5ef03`) |
| Changes | 2 files, +10 -0 |
| Gaps | low 1 |
| Created | 2026-12-12T13:44:47-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · low · Zero and negative amounts are untested

`src/utils/formatPrice.ts:2` · changed

The formatter is only tested with positive values, leaving its output for zero and negative cent amounts unverified.

**Code:**

```ts
return `${(priceCents / 100).toFixed(2)} EUR`;
```

**Existing tests:**

- `src/utils/formatPrice.test.ts`: checks two positive amounts only

**Suggested tests:**

#### 1. `formatsZeroAndNegativeCents`

unit · in `src/utils/formatPrice.test.ts`

Call `formatPrice` with 0 and -5; expect `0.00 EUR` and `-0.05 EUR` respectively.

## Sources

Stacks: react-vite

- stack: `tars:profiles/react-vite/components.md`, `tars:profiles/react-vite/hooks.md`, `tars:profiles/react-vite/performance.md`, `tars:profiles/react-vite/security.md`, `tars:profiles/react-vite/tests.md`, `tars:profiles/react-vite/typescript.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
