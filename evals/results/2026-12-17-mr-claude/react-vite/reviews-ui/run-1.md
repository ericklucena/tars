## Summary

**Ticket:** SHOP-310

The storefront had no way to show what shoppers thought of a product. This adds a reviews section under the product list that loads the reviews of a product and shows each one's author, rating out of five and text.

## Approach

Before, the storefront page showed the product list and the cart count only. Now the app renders a ProductReviews section below the list. When it mounts, the section requests the reviews of product p1 from the products API and lists them in the order received.

The request has no error handling yet: a failed request leaves the list empty with no message.

## Reviewer guide

Read in this order:
1. `src/components/ProductReviews.tsx`: the request and the list; the fetch has no error handling yet
2. `src/components/ProductReviews.test.tsx`: the one test: a mocked fetch and the author name on screen

Can be skipped:
- `src/App.tsx`: wiring only: one import and one element

What matters:
- The fetch in ProductReviews.tsx has no catch and does not check the response status, so a failed request leaves the list empty with no message.

Questions for the reviewer:
- Should the product id stay hardcoded to p1 in App.tsx until the product page exists?

## Known issues

- A failed reviews request shows an empty list with no message.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: a review is listed by its author

## Risk and rollback

**Risk: medium.** It adds a section to the storefront page that every visitor sees, and an open major is still in the fetch.

**Rollback:** Revert the commit; no data changes.

## Screenshots

- [ ] The storefront under the product list, with the reviews of p1 loaded.
