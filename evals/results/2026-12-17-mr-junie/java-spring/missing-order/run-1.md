## Summary

**Ticket:** [SHOP-77](https://jira.example.com/browse/SHOP-77)

When a requested order does not exist, the API should report that it was not found rather than leave the exception without a defined HTTP response. This change maps missing-order exceptions to HTTP 404.

## Approach

The controller now handles `OrderNotFoundException` and responds with `NOT_FOUND`, making the missing-order outcome explicit at the HTTP boundary. The service test also covers placing an order that does not exist, verifying that the service raises the expected exception.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderController.java`: Check that missing-order exceptions produce the intended HTTP status.
2. `src/test/java/example/orders/OrderServiceTest.java`: Check coverage for placing an order that does not exist.

What matters:
- Confirm that only missing-order exceptions are translated to HTTP 404.

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: Covers the missing-order case when placing an order.

## Risk and rollback

**Risk: low.** The change only defines the HTTP response for a missing-order exception.

**Rollback:** Revert the change to restore the previous exception handling behavior.
