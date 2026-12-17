## Summary

**Ticket:** SHOP-310

This adds product reviews to the storefront so shoppers can see feedback alongside a product. The review list loads the selected product's reviews from the API and displays each reviewer, rating and comment.

## Approach

The storefront now includes a reviews section for product p1. The section fetches reviews by product ID and renders the returned entries as a list.

## Reviewer guide

Read in this order:
1. `src/components/ProductReviews.tsx`: Check how review data is loaded and rendered, including the failed-request path.
2. `src/App.tsx`: See where the reviews section is added to the storefront.

What matters:
- Handle unsuccessful responses and request failures so shoppers are not left with an unexplained empty list.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: Checks that a product review appears after loading.

## Risk and rollback

**Risk: medium.** A failed reviews request currently leaves the section empty without an explanation.

**Rollback:** Revert the change to remove the reviews section from the storefront.

## Screenshots

- [ ] Capture the storefront with the product reviews section and a loaded review visible.
