## Summary

**Ticket:** SHOP-310

Shoppers had no way to see what others thought of a product on the storefront. This adds a reviews list under the product list that loads the reviews of the product from the API.

## Approach

Before, the storefront page had no reviews section. Now a new ProductReviews component requests the reviews of a product from the reviews API when it mounts and lists each author, rating and text. The list is re-fetched when the product id changes.

The component is mounted in the app for product p1 only, so the product id is fixed for now.

## Reviewer guide

Read in this order:
1. `src/components/ProductReviews.tsx`: the request and the list; a failed request is not handled yet, see focus
2. `src/App.tsx`: where it is mounted, with the product id fixed to p1

What matters:
- A failed reviews request leaves the list empty with no message; the fetch needs an error path and a status check.

Questions for the reviewer:
- Should the product id come from the page instead of being fixed to p1?

## Known issues

- The product id is fixed to p1 in the app.
- A failed request shows an empty list with no message.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: lists the reviews of a product, with fetch mocked

## Risk and rollback

**Risk: low.** It is a read-only section added to the page; nothing else depends on it.

**Rollback:** Remove the ProductReviews line from App.tsx and delete the component and its test.
