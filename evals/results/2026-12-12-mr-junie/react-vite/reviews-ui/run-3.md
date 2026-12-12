## Summary

Adds a product reviews section to the storefront and retrieves reviews for the selected product.

## Ticket

SHOP-310

## Changes

**Product reviews**
- Fetch and display review authors, ratings, and comments for a product.
- Render product reviews in the storefront.

## Reviewer guide

Start with:
- `src/components/ProductReviews.tsx`: review fetching and rendering

What matters:
- Check request status and failure handling so users receive feedback when reviews cannot be loaded.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: renders a fetched review author

## Risk and rollback

**Risk: medium.** A failed reviews request currently leaves the section empty without an error message.

**Rollback:** Revert the merge; no data changes.

## Screenshots

- [ ] Capture the storefront with a product review and its author, rating, and comment visible.
