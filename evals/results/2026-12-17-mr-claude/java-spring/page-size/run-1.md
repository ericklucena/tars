## Summary

**Ticket:** SHOP-90

The mobile client asks for at most 50 orders per page, and larger pages were timing out. The order list endpoint allowed up to 100, so a request for a larger page could still hit the timeout. This lowers the cap on the order list to 50 so every page a client can request stays within what the endpoint returns in time.

## Approach

Before, the order list clamped the requested page size to 100. Now it clamps to 50, and a request asking for more still gets a page of 50. The default page size of 20 is unchanged.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderController.java`: the page size clamp in the list endpoint, now 50 instead of 100

What matters:
- The clamp applies only to the list endpoint; other endpoints keep their own limits.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: low.** A client that asks for more than 50 orders per page now gets 50 instead of up to 100.

**Rollback:** Revert the one-line change to the clamp.
