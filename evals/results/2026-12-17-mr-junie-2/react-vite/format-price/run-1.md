## Summary

**Ticket:** SHOP-5 (also SHOP-6)

Product prices were formatted inline in the product card. This extracts euro price formatting into a shared utility and uses it to display prices with two decimal places.

The product card now passes the price in cents to a dedicated formatter, which converts it to euros and appends the currency label. Tests cover both a whole-euro amount and a small cents value.

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: Covers whole-euro and small cents values.

## Risk and rollback

**Risk: low.** The change only centralizes the existing display formatting. **Rollback:** Revert the change to restore inline formatting.
