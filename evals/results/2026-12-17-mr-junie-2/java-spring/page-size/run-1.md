## Summary

**Ticket:** SHOP-90

The mobile client requests at most 50 orders per page, while larger pages can time out. This lowers the maximum page size to 50 so oversized requests cannot exceed the mobile client's supported limit.

Order listing previously capped requested pages at 100. It now caps them at 50, while keeping the existing default page size and pagination behavior unchanged.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: low.** Only the upper bound for order-list page size changes. **Rollback:** Revert the change to restore the previous maximum of 100.
