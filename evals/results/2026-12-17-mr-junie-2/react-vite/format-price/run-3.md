## Summary

**Ticket:** SHOP-5 (also SHOP-6)

This change centralizes how product prices are formatted. Product cards now use a shared utility to display cent values as euros with two decimal places.

Price formatting was previously performed directly in the product card. It now delegates to `formatPrice`, keeping the displayed format the same while making the conversion reusable.

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: Covers a whole-euro amount and a five-cent amount.

## Risk and rollback

**Risk: low.** The change extracts existing display formatting without changing its output. **Rollback:** Revert the change to restore formatting in the product card.
