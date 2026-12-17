## Summary

**Ticket:** SHOP-310

The storefront now shows reviews for a product alongside its product list. It requests reviews by product ID and displays each review's author, rating, and text.

## Approach

A new reviews section fetches the selected product's reviews from the reviews endpoint and renders them as a list. The storefront currently mounts it for product `p1`.

## Reviewer guide

Read in this order:
1. `src/components/ProductReviews.tsx`: Review the request and how review data is rendered.
2. `src/App.tsx`: Check where the reviews section is mounted.

What matters:
- In `src/components/ProductReviews.tsx`, check how failed requests and non-success responses are communicated; currently no error message is shown.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: Checks that a fetched review author is displayed.

## Risk and rollback

**Risk: medium.** A failed reviews request leaves the list empty without explaining the failure.

**Rollback:** Revert the change to remove the reviews section.
