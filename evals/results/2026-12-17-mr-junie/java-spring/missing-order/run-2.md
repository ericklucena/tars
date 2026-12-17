## Summary

**Ticket:** [SHOP-77](https://jira.example.com/browse/SHOP-77)

A request for an order that does not exist should report that it was not found rather than leave the exception unhandled. The controller now turns the missing-order exception into an HTTP 404 response.

Before, the controller did not handle OrderNotFoundException, so a missing order had no explicit not-found response. Now an exception handler on the controller maps that exception to HTTP 404.

The service test also covers placing an order when the referenced order is unknown, ensuring that this path raises the missing-order exception.

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: Covers the unknown-order place case.

## Risk and rollback

**Risk: low.** The change only maps a specific missing-order exception to a not-found response. **Rollback:** Revert the change.
