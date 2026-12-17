## Summary

**Ticket:** [SHOP-77](https://jira.example.com/browse/SHOP-77)

A request for an order that does not exist needs to report that the resource is missing rather than leave the exception unmapped. This change returns HTTP 404 when the controller receives an `OrderNotFoundException`.

The controller now handles `OrderNotFoundException` and responds with `NOT_FOUND`, keeping the missing-order response at the HTTP boundary. The service test also covers placing an order that cannot be found.

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: Adds coverage for placing an unknown order.

## Risk and rollback

**Risk: low.** The change only maps a specific missing-order exception to an HTTP status. **Rollback:** Revert the change.
