# Test gaps in `feature/ABC-123-login`

**Test gaps: high 1 · medium 1 · low 1.** Expired coupons and refund rounding have no tests.

| | |
|---|---|
| Target | branch `feature/ABC-123-login` against `origin/main` (`1111111..3333333`) |
| Changes | 5 files, +25 -5 |
| Gaps | high 1 · medium 1 · low 1 |
| Created | 2026-12-12T10:00:00+01:00 · TARS 0.3.0 · schema 1.0 |

## Gaps

### G1 · high · Expired coupons are still applied

`src/main/java/app/Discount.java:42-60` · changed

`apply` checks the coupon code but not its `expiresAt`. An expired coupon gives the full discount.

**Code:**

```java
if (coupon.code().equals(code)) {
    return total.multiply(coupon.rate());
}
```

**Existing tests:**

- `src/test/java/app/DiscountTest.java`: Covers a valid coupon; no test sets an expiry date.

**Suggested tests:**

#### 1. `rejectsExpiredCoupon`

unit · in `src/test/java/app/DiscountTest.java`

A coupon that expired yesterday. `apply` returns the total unchanged.

```java
@Test
void rejectsExpiredCoupon() {
    var coupon = new Coupon("X", rate, yesterday);
    assertEquals(total, discount.apply(coupon, "X", total));
}
```

#### 2. `acceptsCouponOnItsLastDay`

unit · in `src/test/java/app/DiscountTest.java`

A coupon that expires today is still applied.

### G2 · medium · Refund rounding is untested

`src/main/java/app/Refund.java:10-25` · not changed by this target

`Refund.amount` rounds half up. Nothing checks amounts that end in half a cent.

**Code:**

```java
return paid.multiply(share).setScale(2, RoundingMode.HALF_UP);
```

**Existing tests:** none found that reach this code.

**Suggested tests:**

#### 1. `roundsHalfCentUp`

unit · in `src/test/java/app/RefundTest.java`

Pay 10.01 and refund half. The refund is 5.01.

### G3 · low · Mapped fields are not checked

`src/components/OrderCard.tsx` · changed

The mapper copies fields one by one; a missed field would go unnoticed.

**Code:**

```tsx
export const toCard = (o: Order) => ({ id: o.id, total: o.total });
```

**Existing tests:**

- `src/components/OrderCard.test.tsx`: Renders the card; does not check the total.
- `src/components/List.test.tsx`: Only checks that a card is shown.

**Suggested tests:**

#### 1. `shows the order total`

integration · in `src/components/OrderCard.test.tsx`

Render a card for an order of 12.50. The text `12.50` is on screen.

```tsx
it("shows the order total", () => {
  render(<OrderCard order={order} />);
  expect(screen.getByText("12.50")).toBeInTheDocument();
});
```

## Not examined

| File | Reason | Detail |
|---|---|---|
| `yarn.lock` | ignored | `**/*.lock` |
| `assets/logo.png` | binary |  |

## Warnings

- working tree has uncommitted changes; they are not part of this target

## Sources

Stacks: java, react-vite

- project: `AGENTS.md`
- stack: `tars:profiles/java/tests.md`, `tars:profiles/react-vite/tests.md`
- baseline: `tars:profiles/baseline/tests.md`
