# Test gaps in `cart-summary`

**Test gaps: high 1.** Cart totals and threshold discounts have no tests.

| | |
|---|---|
| Target | branch `cart-summary` against `main` (`7f5c3d5..5b14725`) |
| Changes | 3 files, +27 -2 |
| Gaps | high 1 |
| Created | 2026-12-12T13:44:18-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · high · Cart totals and threshold discounts are untested

`src/components/CartSummary.tsx:11-19` · changed

The new total calculation sums matching products and applies a 10% discount only when the subtotal exceeds 10,000 cents. No test exercises this calculation or the rendered total, so incorrect totals or threshold behavior could go unnoticed.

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

Provide products and cart lines whose subtotal is exactly 10,000 cents and then 10,001 cents. `cartTotalCents` returns 10,000 for the first and the rounded 90% total for the second.

```tsx
test("applies a discount only above the threshold", () => {
  const products = [{ id: "p1", name: "Item", priceCents: 10000 }];
  expect(cartTotalCents([{ productId: "p1", quantity: 1 }], products)).toBe(10000);
  products[0].priceCents = 10001;
  expect(cartTotalCents([{ productId: "p1", quantity: 1 }], products)).toBe(9001);
});
```

#### 2. `rendersTheCalculatedTotal`

unit · in `src/components/CartSummary.test.tsx`

Render CartSummary with a cart and matching product totaling 11,000 cents. The visible text shows `Total: 99.00 EUR`.

## Sources

Stacks: react-vite

- stack: `tars:profiles/react-vite/components.md`, `tars:profiles/react-vite/hooks.md`, `tars:profiles/react-vite/performance.md`, `tars:profiles/react-vite/security.md`, `tars:profiles/react-vite/tests.md`, `tars:profiles/react-vite/typescript.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
