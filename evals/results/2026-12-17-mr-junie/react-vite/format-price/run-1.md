## Summary

**Ticket:** SHOP-5 (also SHOP-6)

This extracts price formatting from the product card into a reusable utility. The utility converts prices in cents to euros with two decimal places, and the product card uses it to display prices.

Price formatting was previously performed inline in the product card. It now calls a shared utility that divides cents by 100, formats the result to two decimal places, and appends the EUR currency label. Tests cover a whole-euro amount and a small cent amount.

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: Checks formatting for 2500 and 5 cents.

## Risk and rollback

**Risk: low.** The change only extracts existing price display logic into a small utility. **Rollback:** Revert the change to restore inline formatting in the product card.
