## Summary

**Ticket:** SHOP-310

This adds product reviews to the storefront so shoppers can see feedback alongside the product list. The review section fetches reviews for the selected product and displays each reviewer, rating, and comment.

## Approach

The storefront now renders a review section for product p1. The section requests that product's reviews from the reviews API and lists the returned author, rating, and body.

## Reviewer guide

Read in this order:
1. `src/components/ProductReviews.tsx`: Review the request lifecycle and how returned reviews are displayed.
2. `src/App.tsx`: Check how the review section is added to the storefront.

What matters:
- In ProductReviews.tsx, check that failed or unsuccessful requests are handled and shown to the user.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: Checks that a product review is rendered from the API response.

## Risk and rollback

**Risk: medium.** The new section depends on the reviews API and currently has no visible failure handling.

**Rollback:** Revert the change to remove the review section from the storefront.

## Screenshots

- [ ] Capture the storefront with a product review showing its author, rating, and comment.
