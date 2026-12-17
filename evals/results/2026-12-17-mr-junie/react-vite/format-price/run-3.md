## Summary

**Ticket:** SHOP-5 (also SHOP-6)

Price formatting was embedded in the product card, making the behavior harder to reuse and verify. This extracts the cents-to-euros conversion into a utility and uses it when displaying product prices.

The product card previously converted cents to euros inline. It now delegates formatting to a standalone utility, which returns a euro amount with two decimal places. A focused test covers whole-euro and sub-euro values.

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: Covers whole-euro and sub-euro formatting.

## Risk and rollback

**Risk: low.** The change only extracts existing price display formatting. **Rollback:** Revert the change to restore inline formatting.
