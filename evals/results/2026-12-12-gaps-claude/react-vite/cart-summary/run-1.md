# Test gaps in `cart-summary`

**Test gaps: high 1 · medium 2 · low 1.** The new cart total's discount has no test.

| | |
|---|---|
| Target | branch `cart-summary` against `main` (`7f5c3d5..5b14725`) |
| Changes | 3 files, +27 -2 |
| Gaps | high 1 · medium 2 · low 1 |
| Created | 2026-12-12T13:40:34-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · high · The 10% discount over the threshold is untested

`src/components/CartSummary.tsx:16-18` · changed

`cartTotalCents` takes 10% off any subtotal above 10000 cents. No test checks the discounted total, so a wrong percentage or a dropped discount would reach customers unnoticed.

**Code:**

```tsx
return Math.round(subtotal - (subtotal * DISCOUNT_PERCENT) / 100);
```

**Existing tests:** none found that reach this code.

**Suggested tests:**

#### 1. `appliesTenPercentDiscountAboveThreshold`

unit · in `src/components/CartSummary.test.tsx`

One line with priceCents 6000 and quantity 2 (subtotal 12000). `cartTotalCents` returns 10800.

```tsx
test("applies a 10% discount above the threshold", () => {
  const products = [{ id: "p1", name: "Lamp", priceCents: 6000 }];
  expect(cartTotalCents([{ productId: "p1", quantity: 2 }], products)).toBe(10800);
});
```

#### 2. `roundsDiscountedTotalToWholeCents`

unit · in `src/components/CartSummary.test.tsx`

A subtotal above the threshold whose discount is fractional, such as 10001 cents. `cartTotalCents` returns a whole number of cents (9001).

### G2 · medium · The threshold boundary is untested

`src/components/CartSummary.tsx:16` · changed

The discount applies only when the subtotal is strictly greater than 10000 cents. A subtotal of exactly 10000 must stay undiscounted; a change from `>` to `>=` would go unnoticed.

**Code:**

```tsx
if (subtotal > DISCOUNT_THRESHOLD_CENTS) {
```

**Existing tests:** none found that reach this code.

**Suggested tests:**

#### 1. `doesNotDiscountSubtotalExactlyAtThreshold`

unit · in `src/components/CartSummary.test.tsx`

A subtotal of exactly 10000 cents. `cartTotalCents` returns 10000.

### G3 · medium · The rendered total is untested

`src/components/CartSummary.tsx:23-24` · changed

`CartSummary` formats the total in euros with two decimals and the EUR suffix. Nothing renders it, so a formatting change would pass unnoticed.

**Code:**

```tsx
return <p>Total: {(total / 100).toFixed(2)} EUR</p>;
```

**Existing tests:** none found that reach this code.

**Suggested tests:**

#### 1. `showsDiscountedTotalInEuros`

unit · in `src/components/CartSummary.test.tsx`

Render with a cart whose subtotal is 12000 cents. The screen shows "Total: 108.00 EUR".

### G4 · low · Cart lines for unknown products are ignored

`src/components/CartSummary.tsx:13-14` · changed

A cart line whose product is missing from `products` adds nothing to the subtotal. No test pins that behavior.

**Code:**

```tsx
return sum + (product ? product.priceCents * line.quantity : 0);
```

**Existing tests:** none found that reach this code.

**Suggested tests:**

#### 1. `ignoresLinesWithUnknownProduct`

unit · in `src/components/CartSummary.test.tsx`

A cart with one line for a product not in `products`. `cartTotalCents` returns 0.

## Sources

Stacks: react-vite

- stack: `tars:profiles/react-vite/components.md`, `tars:profiles/react-vite/hooks.md`, `tars:profiles/react-vite/performance.md`, `tars:profiles/react-vite/security.md`, `tars:profiles/react-vite/tests.md`, `tars:profiles/react-vite/typescript.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
