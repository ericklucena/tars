## Summary

**Ticket:** SHOP-5 (also SHOP-6)

This extracts the product price display into a reusable formatter. Product cards now call the helper to render cents as euros with two decimal places.

Price formatting was previously done inline in the product card. It now lives in a small utility that converts cents to a two-decimal euro string, keeping the displayed output unchanged.

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: Covers a whole-euro amount and a five-cent amount.

## Risk and rollback

**Risk: low.** The change extracts existing display formatting without changing its output. **Rollback:** Revert the change to restore inline formatting.
