## Summary

This extracts price formatting from the product card into a reusable utility.

## Ticket

SHOP-5

Also named: SHOP-6

## Changes

**Product price display**
- `ProductCard` uses `formatPrice` to render prices in euros with two decimal places.
- Add a formatter test covering a whole-euro amount and a sub-euro amount.

## Reviewer guide

Start with:
- `src/utils/formatPrice.ts`: check the cents-to-euros conversion and output format
- `src/components/ProductCard.tsx`: see how the formatter is used in the product display

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: checks two-decimal EUR formatting for 2500 and 5 cents

## Risk and rollback

**Risk: low.** The change only extracts the existing display conversion into a utility.

**Rollback:** Revert the merge; no data changes.

## Screenshots

- [ ] Capture a product card showing its price with two decimal places and the EUR suffix.
