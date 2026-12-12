# Test gaps in `tested`

**Test gaps: low 1.** The zero-price boundary is not tested.

| | |
|---|---|
| Target | branch `tested` against `main` (`7f5c3d5..1a5ef03`) |
| Changes | 2 files, +10 -0 |
| Gaps | low 1 |
| Created | 2026-12-12T13:45:54-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · low · Zero cents formatting is not covered

`src/utils/formatPrice.ts:1-2` · changed

The test checks positive amounts only, so it does not verify that a zero price is formatted with two decimal places and the EUR suffix.

**Code:**

```ts
return `${(priceCents / 100).toFixed(2)} EUR`;
```

**Existing tests:**

- `src/utils/formatPrice.test.ts`: covers positive amounts only

**Suggested tests:**

#### 1. `formatsZeroCents`

unit · in `src/utils/formatPrice.test.ts`

Call `formatPrice` with 0 cents. It returns `0.00 EUR`.

## Sources

Stacks: react-vite

- stack: `tars:profiles/react-vite/components.md`, `tars:profiles/react-vite/hooks.md`, `tars:profiles/react-vite/performance.md`, `tars:profiles/react-vite/security.md`, `tars:profiles/react-vite/tests.md`, `tars:profiles/react-vite/typescript.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
