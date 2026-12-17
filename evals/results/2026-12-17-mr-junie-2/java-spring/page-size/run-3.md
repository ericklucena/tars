## Summary

**Ticket:** SHOP-90

Larger order pages time out, while the mobile client asks for at most 50. This caps order-list responses at 50 to avoid requests for unnecessarily large pages.

The endpoint previously allowed page sizes up to 100. It now limits the requested size to 50 before passing it to the order service; smaller requested sizes are unchanged.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: low.** Only the maximum page size for order listing changes. **Rollback:** Revert the change to restore the previous limit of 100.
