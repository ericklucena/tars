## Summary

**Ticket:** SHOP-5 (also SHOP-6)

The product card formatted its price inline. This moves that formatting into formatPrice, a function with its own test, and the card calls it. The text shown to users does not change.

Before, ProductCard divided the price in cents by 100, applied two decimals and added the EUR suffix itself. Now formatPrice does that work, and ProductCard passes it the price in cents.

The output is the same: 2500 cents still shows as 25.00 EUR, and the new test checks that case and a value under one euro.

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: cents to euros for 2500 and 5

## Risk and rollback

**Risk: low.** A pure function with the same output as the code it replaces. **Rollback:** Revert the commit; no data changes.
