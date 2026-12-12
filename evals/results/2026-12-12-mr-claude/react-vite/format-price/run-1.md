## Summary

Price formatting was inline in the product card. This moves it into a `formatPrice` helper so other views can show prices the same way.

## Ticket

SHOP-5

Also named: SHOP-6

## Changes

**Price formatting**
- `formatPrice` turns a price in cents into a two-decimal EUR string.

**Product card**
- `ProductCard` shows its price through `formatPrice`; the rendered text is unchanged.

## Reviewer guide

Start with:
- `src/utils/formatPrice.ts`: the new helper, the only logic in the change
- `src/components/ProductCard.tsx`: the call site that replaced the inline formatting

What matters:
- The output must stay identical to the old inline expression, including the EUR suffix.

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: whole euros, and a value below one euro

## Risk and rollback

**Risk: low.** A pure function extracted from one call site with identical output.

**Rollback:** Revert the commit; no data changes.
