## Summary

Asking for an order that does not exist returned a server error instead of a clear not-found reply. This maps the missing-order exception to HTTP 404 in the order controller and covers the case in the service tests.

## Ticket

[SHOP-77](https://jira.example.com/browse/SHOP-77)

## Changes

**Order controller**
- A `OrderNotFoundException` raised by the order endpoints now returns 404 Not Found.

## Reviewer guide

Start with:
- `src/main/java/example/orders/OrderController.java`: the new exception handler at the bottom of the class
- `src/test/java/example/orders/OrderServiceTest.java`: the new unknown-order test

What matters:
- The 404 mapping lives in this controller only; check that the exception is not thrown from another controller that needs the same mapping.

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: placing an order for an unknown id throws OrderNotFoundException
- Commit `4dca62a` Cover the missing order case: covers the missing order case

## Risk and rollback

**Risk: low.** A small change that only affects the response for a missing order.

**Rollback:** Revert the commits; no data changes.
