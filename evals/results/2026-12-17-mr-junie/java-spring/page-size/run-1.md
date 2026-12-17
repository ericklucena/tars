## Summary

**Ticket:** SHOP-90

The mobile client asks for at most 50 orders, while larger pages time out. This lowers the maximum page size returned by the orders endpoint from 100 to 50, matching the client's limit and avoiding oversized requests.

The endpoint still honors the requested page size up to the new limit; requests above 50 are capped before being passed to the order service. The default page size and pagination behavior are unchanged.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: low.** Only the maximum page size for listing orders changes. **Rollback:** Revert the change to restore the previous limit of 100.
