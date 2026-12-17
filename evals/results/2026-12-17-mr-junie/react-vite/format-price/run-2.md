## Summary

**Ticket:** SHOP-5 (also SHOP-6)

This moves euro price formatting into a shared utility. Product cards now use that utility to display prices in euros with two decimal places.

Price cards previously converted cents to euros and formatted the value inline. The new utility owns that conversion and formatting, and the card delegates to it, keeping the displayed result unchanged.

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: Checks euros and fractional cents formatting.

## Risk and rollback

**Risk: low.** The change preserves the existing price display while extracting its formatting. **Rollback:** Revert the change to restore inline formatting.
