## Summary

**Ticket:** SHOP-90

Order list pages above a certain size were timing out, and the mobile client never asks for more than 50 per page. This caps the page size at 50, so the endpoint no longer serves the pages that time out.

## Approach

Before, the order list accepted a page size of up to 100, and larger pages could time out. Now the controller caps the requested size at 50 before it calls the service.

A caller that asks for more than 50 gets 50 back, with no error. The cap was set at 50 to match what the mobile client already requests.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderController.java`: the cap is the single changed line in the list endpoint

What matters:
- A request for more than 50 now gets 50 items with no error; check that no other caller depends on the larger pages.

Questions for the reviewer:
- Should a request above 50 get an error instead of a silent cap?

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: medium.** Any caller that asks for more than 50 items per page now gets a shorter page, with no error.

**Rollback:** Revert the commit; no data changes.
