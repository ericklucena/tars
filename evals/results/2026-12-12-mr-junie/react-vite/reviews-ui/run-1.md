## Summary

The storefront now displays reviews for a product, fetched from the product reviews endpoint.

## Ticket

SHOP-310

## Changes

**Product reviews**
- Add a reviews section that fetches and lists each review's author, rating, and body.
- Render reviews for product p1 on the storefront.

## Reviewer guide

Start with:
- `src/components/ProductReviews.tsx`: review fetching and rendering

What matters:
- Check how failed requests and non-success responses are communicated; currently the list remains empty without an error message.

## How it was tested

- Test file `src/components/ProductReviews.test.tsx`: renders a fetched review

## Risk and rollback

**Risk: medium.** A product reviews request failure is not surfaced to the user.

**Rollback:** Revert the merge; no data changes.

## Screenshots

- [ ] Capture the storefront with the product reviews section and at least one review visible.
