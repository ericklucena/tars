## Summary

**Ticket:** [SHOP-77](https://jira.example.com/browse/SHOP-77)

A request for an order that does not exist now gets a 404 Not Found, not a generic error. The order service already raises a specific not-found exception for this case, and the controller now turns it into the matching status. A new test covers placing an order that does not exist.

## Approach

Before, the order controller had no handler for the not-found exception, so a missing order was not reported as a 404. Now the controller has an exception handler for it that responds with 404 and an empty body.

The handler is set on the order controller only. Other controllers that throw the same exception are not affected by this change.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderController.java`: the new handler maps the not-found exception to 404 with no body
2. `src/test/java/example/orders/OrderServiceTest.java`: placing an order that does not exist throws the not-found exception

What matters:
- The 404 mapping applies to OrderController only; check whether other controllers need the same handling.

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: placing an order that does not exist throws the not-found exception
- Commit `4dca62a` Cover the missing order case: Cover the missing order case

## Risk and rollback

**Risk: low.** Only one exception is mapped, and only in the order controller.

**Rollback:** Revert the two commits; no data changes.
