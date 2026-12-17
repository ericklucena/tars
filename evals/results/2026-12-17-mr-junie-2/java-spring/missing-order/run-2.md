## Summary

**Ticket:** [SHOP-77](https://jira.example.com/browse/SHOP-77)

Clients need a clear not-found response when they request an order that does not exist. This maps missing-order errors from order endpoints to HTTP 404 and covers the unknown-order placement case.

Missing orders previously surfaced without a controller-specific not-found response. The controller now handles OrderNotFoundException with HTTP 404, while the service test checks that attempting to place an unknown order raises that exception.

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: covers placing an unknown order
- Commit `4dca62a` Cover the missing order case: covers the missing order case

## Risk and rollback

**Risk: low.** The change only maps an existing exception to a not-found response. **Rollback:** Revert the change.
