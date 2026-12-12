## Summary

Shoppers had no way to see what others thought of a product. This adds a reviews list under the product list, loaded from the reviews API for each product.

## Ticket

SHOP-310

## Changes

**Product reviews**
- `ProductReviews` loads and lists the reviews of a product: author, rating out of 5 and body.

**Storefront**
- `App` shows the reviews section below the product list.

## Reviewer guide

Start with:
- `src/components/ProductReviews.tsx`: the fetch and the rendered list
- `src/App.tsx`: where the section is mounted; the product id is hard-coded to p1 for now

What matters:
- A failed or non-OK reviews request leaves the list empty with no message; the fetch has no error handling yet.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: lists the reviews of a product

## Risk and rollback

**Risk: medium.** It adds a network call on the storefront page, and the failure path is not handled yet.

**Rollback:** Revert the commit; the section is removed and no data changes.
