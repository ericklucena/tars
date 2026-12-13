# Coupon codes at checkout

| | |
|---|---|
| Topic | add coupon codes to checkout |
| Created | 2026-12-12T10:00:00+00:00 · TARS 0.3.0 · schema 1.2 |

## Goal

Let shoppers enter a coupon code at checkout and see the discount before paying. Marketing creates the codes.

Second paragraph the chat leaves out.

## Decisions

- **who creates codes**: Marketing, through an admin page; shoppers only redeem.
- **stacking \| limit** · `src/cart/service.ts:22-24`: One code per order; codes do not stack.
- **\*where it applies** · `src/cart/total.ts:5-18`: On the cart total, before tax.

## Rejected

- **per-item discounts**: Too many rules for a first version.

## Open questions

- **expiry**: Recommended: a date and a use count on every code.
- **refunds**: Recommended: a refund returns the discount to the order, not a new code.

## Risks

- **total is rounded twice** · `src/cart/total.ts:5-18`: A discount could be off by a cent.

## Next steps

1. **write the redeem rules**: Decide expiry and use counts first.
2. **add a coupon table**: One row per code.
3. **change the total**: Apply the discount in total.ts.
