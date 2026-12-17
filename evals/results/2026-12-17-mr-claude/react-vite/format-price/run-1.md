## Summary

**Ticket:** SHOP-5 (also SHOP-6)

The product card built its price text inline, so any other place that shows a price would have to repeat the same division and currency suffix. This moves that formatting into a single formatPrice function that the card now calls, with the displayed output unchanged.

## Approach

Before, the card divided the cents by 100, rounded to two decimals and appended "EUR" itself. Now formatPrice takes the amount in cents and returns the same text, "25.00 EUR" for 2500, and the card just renders its result.

The behaviour is the same as before. The new tests pin the output for a whole-euro amount and for a value under ten cents.

## Reviewer guide

Read in this order:
1. `src/utils/formatPrice.ts`: the formatting itself: cents in, text out, same rounding as before
2. `src/components/ProductCard.tsx`: the price line now calls formatPrice; nothing else changed

What matters:
- The displayed text must stay the same, including the " EUR" suffix and two decimals.

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: a whole-euro amount and a value under ten cents

## Risk and rollback

**Risk: low.** A pure function with the same output as the inline code it replaces.

**Rollback:** Revert the commit; no data changes.
