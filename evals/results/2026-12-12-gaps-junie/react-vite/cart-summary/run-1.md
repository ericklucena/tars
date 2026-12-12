# Test gaps in `cart-summary`

**Test gaps: high 1.** Cart totals and threshold discounts have no tests.

| | |
|---|---|
| Target | branch `cart-summary` against `main` (`7f5c3d5..5b14725`) |
| Changes | 3 files, +27 -2 |
| Gaps | high 1 |
| Created | 2026-12-12T13:43:15-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · high · Cart totals and threshold discounts are untested

`src/components/CartSummary.tsx:11-20` · changed

The new cart total calculation sums product prices by quantity and applies a 10% discount only when the subtotal is greater than 10000 cents, but no test reaches this behavior.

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

#### 1. `calculatesCartTotalAndAppliesDiscountAboveThreshold`

unit · in `src/components/CartSummary.test.tsx`

With products priced in cents and cart lines with quantities, call `cartTotalCents` for a subtotal exactly 10000 cents and then one above it; the first total remains undiscounted and the second is reduced by 10%.

```tsx
import { expect, test } from "vitest";
import { cartTotalCents } from "./CartSummary";

test("applies a discount only above the threshold", () => {
  const products = [{ id: "p1", name: "Lamp", priceCents: 5000 }];
  expect(cartTotalCents([{ productId: "p1", quantity: 2 }], products)).toBe(10000);
  expect(cartTotalCents([{ productId: "p1", quantity: 3 }], products)).toBe(13500);
});
```

#### 2. `ignoresCartLinesWithoutMatchingProducts`

unit · in `src/components/CartSummary.test.tsx`

Include one cart line with no matching product and one valid line; `cartTotalCents` returns only the valid line's amount.

## Sources

Stacks: react-vite

- stack: `tars:profiles/react-vite/components.md`, `tars:profiles/react-vite/hooks.md`, `tars:profiles/react-vite/performance.md`, `tars:profiles/react-vite/security.md`, `tars:profiles/react-vite/tests.md`, `tars:profiles/react-vite/typescript.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
