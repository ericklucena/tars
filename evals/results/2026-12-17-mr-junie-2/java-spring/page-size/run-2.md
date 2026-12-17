## Summary

**Ticket:** SHOP-90

The mobile client requests at most 50 orders per page, while larger pages can time out. This caps the requested page size at 50 to keep order-list requests within the mobile client's limit.

The order-list endpoint previously allowed page sizes up to 100. It now limits the size passed to the service to 50, while keeping the existing default page size and page selection unchanged.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: low.** Only the maximum page size requested from the order service changes. **Rollback:** Revert the change to restore the previous limit of 100.
