## Summary

This extracts euro price formatting from the product card into a reusable utility.

## Ticket

SHOP-5

Also named: SHOP-6

## Changes

**Price formatting**
- Add `formatPrice` to convert cents to euros with two decimal places.
- Use the utility to display product prices in `ProductCard`.

## Reviewer guide

Start with:
- `src/utils/formatPrice.ts`: the extracted price conversion
- `src/components/ProductCard.tsx`: the utility's use in the product display

What matters:
- Check that prices in cents remain formatted with two decimal places.

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: checks whole-euro and sub-euro price formatting

## Risk and rollback

**Risk: low.** The change only extracts existing price formatting into a small utility.

**Rollback:** Revert the merge; no data changes.

## Screenshots

- [ ] Capture a product card showing its price with two decimal places and the EUR suffix.
