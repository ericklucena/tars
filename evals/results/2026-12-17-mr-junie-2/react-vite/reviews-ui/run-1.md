## Summary

**Ticket:** SHOP-310

This adds product reviews to the storefront. The review list is loaded for a product and displays each review's author, rating and text.

## Approach

The storefront now includes a reviews section for product p1. The component requests reviews from the product-specific API endpoint and renders the returned entries in a list.

## Reviewer guide

Read in this order:
1. `src/components/ProductReviews.tsx`: check the request handling and how review data is rendered
2. `src/App.tsx`: check where the reviews section is included in the storefront
3. `src/components/ProductReviews.test.tsx`: check the rendered-review coverage

What matters:
- Handle unsuccessful requests so the reviews section does not silently remain empty.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: checks that a returned review author is displayed

## Risk and rollback

**Risk: medium.** A failed reviews request is not handled and leaves the section empty without feedback.

**Rollback:** Revert the change to remove the reviews section.
