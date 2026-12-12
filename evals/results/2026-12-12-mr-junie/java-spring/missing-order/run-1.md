## Summary

Missing orders now return HTTP 404 from the order controller instead of an unhandled error.

## Ticket

[SHOP-77](https://jira.example.com/browse/SHOP-77)

## Changes

**Order API**
- Handle `OrderNotFoundException` with an HTTP 404 response.

**Order tests**
- Cover placing an order that does not exist.

## Reviewer guide

Start with:
- `src/main/java/example/orders/OrderController.java`: the controller's missing-order response handler
- `src/test/java/example/orders/OrderServiceTest.java`: the unknown-order placement case

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: unknown-order placement raises `OrderNotFoundException`
- Commit `4dca62a` Cover the missing order case: covers the missing order case

## Risk and rollback

**Risk: low.** The change maps a specific missing-order exception to a client error response.

**Rollback:** Revert the merge to restore the previous exception handling.
