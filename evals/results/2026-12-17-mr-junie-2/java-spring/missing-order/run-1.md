## Summary

**Ticket:** [SHOP-77](https://jira.example.com/browse/SHOP-77)

Requests for an order that does not exist should report that it was not found, rather than leaving the error without an HTTP response mapping. This maps the missing-order exception to HTTP 404 and adds coverage for placing an order that does not exist.

The controller now handles OrderNotFoundException and responds with HTTP 404. The service test also verifies that placing an unknown order raises that exception.

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: Covers placing an order with an unknown order ID.
- Commit `4dca62a` Cover the missing order case: Covers the missing order case.

## Risk and rollback

**Risk: low.** The change only maps a specific exception to a client error response. **Rollback:** Revert the change.
