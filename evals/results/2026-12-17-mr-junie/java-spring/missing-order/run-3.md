## Summary

**Ticket:** [SHOP-77](https://jira.example.com/browse/SHOP-77)

Requests for missing orders should return 404 rather than exposing an unhandled not-found exception. This maps the order-not-found exception to HTTP 404 and covers placing an order that does not exist.

Before, an `OrderNotFoundException` raised by the order operations had no HTTP mapping at the controller, so a missing order could produce an unhandled server error. The controller now handles that exception with a 404 response.

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: Covers placing an order when the requested order is missing.

## Risk and rollback

**Risk: low.** The change only maps a specific missing-order exception to a client error response. **Rollback:** Revert the change to restore the previous exception handling.
