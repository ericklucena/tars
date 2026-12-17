## Summary

**Ticket:** SHOP-310

This adds product reviews to the storefront so shoppers can see feedback alongside the product list. The component requests reviews for a product and displays each review's author, rating, and text.

## Approach

The storefront now mounts a reviews section for product `p1`. The section fetches that product's reviews from the API and renders the returned author, rating, and body in a list.

## Reviewer guide

Read in this order:
1. `src/components/ProductReviews.tsx`: Check how review data is requested and rendered.
2. `src/App.tsx`: Check where the reviews section is connected to the storefront.

What matters:
- Handle failed requests and unsuccessful responses so shoppers are not left with an empty list without explanation.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: Checks that a returned review's author is displayed.

## Risk and rollback

**Risk: medium.** A failed reviews request currently leaves the section empty without an error message.

**Rollback:** Revert the merge to remove the reviews section.
