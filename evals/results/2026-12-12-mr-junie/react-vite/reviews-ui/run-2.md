## Summary

Add product review retrieval and display to the storefront.

## Ticket

SHOP-310

## Changes

**Product reviews**
- Fetch and display reviews for a product, including author, rating, and review text.
- Render the reviews component for product p1 in the storefront.

## Reviewer guide

Start with:
- `src/components/ProductReviews.tsx`: review fetching and rendering

What matters:
- Check how failed responses and fetch errors are surfaced; the list currently remains empty without a message.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: renders a fetched review

## Risk and rollback

**Risk: medium.** A failed reviews request is not handled and leaves the section empty without feedback.

**Rollback:** Revert the merge to remove the reviews component from the storefront.

## Screenshots

- [ ] Show the storefront with a product review, including its author, rating, and text.
