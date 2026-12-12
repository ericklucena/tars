## Summary

This extracts price formatting from the product card into a reusable utility, keeping the displayed euro amount formatted to two decimal places.

## Ticket

SHOP-5

Also named: SHOP-6

## Changes

**Product prices**
- `formatPrice` converts cents to a euro string with two decimal places.
- `ProductCard` uses the shared formatter to display prices.

## Reviewer guide

Start with:
- `src/utils/formatPrice.ts`: the price conversion and output format
- `src/components/ProductCard.tsx`: how the formatter is used in the product UI

What matters:
- Check that cent values retain the expected two-decimal euro display.

## How it was tested

- Test file `src/utils/formatPrice.test.ts`: checks whole-euro and sub-euro cent values

## Risk and rollback

**Risk: low.** The change only extracts existing price formatting into a small utility.

**Rollback:** Revert the merge to restore inline formatting.

## Screenshots

- [ ] Capture a product card showing its formatted euro price.
