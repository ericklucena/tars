## Summary

**Ticket:** SHOP-310

This adds product reviews to the storefront so shoppers can see feedback while viewing products. The reviews are fetched for the selected product and displayed with each reviewer's name, rating, and comment.

## Approach

The storefront now includes a reviews section for product p1. The component requests that product's reviews from the API and renders the returned entries as a list.

## Reviewer guide

Read in this order:
1. `src/components/ProductReviews.tsx`: Review the request and how review data is displayed.
2. `src/App.tsx`: Check where the reviews section is added to the storefront.

What matters:
- Handle unsuccessful requests and show shoppers useful feedback instead of leaving the list empty.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: Checks that a fetched review author's name is displayed.

## Risk and rollback

**Risk: medium.** A failed reviews request currently leaves the section empty without an explanation.

**Rollback:** Revert the merge to remove the reviews section.
