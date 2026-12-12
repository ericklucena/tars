# Test gaps in `cart-summary`

**Test gaps: high 1.** Cart totals and threshold discounts have no tests.

| | |
|---|---|
| Target | branch `cart-summary` against `main` (`7f5c3d5..5b14725`) |
| Changes | 3 files, +27 -2 |
| Gaps | high 1 |
| Created | 2026-12-12T13:43:45-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · high · Cart totals and threshold discounts are untested

`src/components/CartSummary.tsx:11-19` · changed

The new total calculation sums matching product prices and applies a 10% discount only when the subtotal exceeds 10,000 cents. No test checks the undiscounted boundary, discounted result, or the rendered total, so errors can produce incorrect amounts.

**Code:**

```tsx
export function cartTotalCents(cart: CartLine[], products: Product[]): number {
  const subtotal = cart.reduce((sum, line) => {
    const product = products.find((p) => p.id === line.productId);
    return sum + (product ? product.priceCents * line.quantity : 0);
  }, 0);
  if (subtotal > DISCOUNT_THRESHOLD_CENTS) {
    return Math.round(subtotal - (subtotal * DISCOUNT_PERCENT) / 100);
  }
  return subtotal;
}
```

**Existing tests:** none found that reach this code.

**Suggested tests:**

#### 1. `appliesDiscountOnlyAboveThreshold`

unit · in `src/components/CartSummary.test.tsx`

With one product priced at 10,000 cents and another cart priced above the threshold, `cartTotalCents` returns 10,000 for the boundary and 90% of the above-threshold subtotal.

```tsx
test("applies a discount only above the threshold", () => {
  const product = { id: "p1", name: "Lamp", priceCents: 10000 };
  expect(cartTotalCents([{ productId: "p1", quantity: 1 }], [product])).toBe(10000);
  expect(cartTotalCents([{ productId: "p1", quantity: 2 }], [product])).toBe(18000);
});
```

#### 2. `rendersCartTotalInEuros`

unit · in `src/components/CartSummary.test.tsx`

Render `CartSummary` with a cart totaling 10,000 cents and its matching product; the visible paragraph says `Total: 100.00 EUR`.

## Sources

Stacks: react-vite

- stack: `tars:profiles/react-vite/components.md`, `tars:profiles/react-vite/hooks.md`, `tars:profiles/react-vite/performance.md`, `tars:profiles/react-vite/security.md`, `tars:profiles/react-vite/tests.md`, `tars:profiles/react-vite/typescript.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
