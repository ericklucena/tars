## Summary

A missing order raises `OrderNotFoundException`; this handles that exception in the controller and returns HTTP 404.

## Ticket

[SHOP-77](https://jira.example.com/browse/SHOP-77)

## Changes

**Order API**
- Handle `OrderNotFoundException` with an HTTP 404 response.

**Order service tests**
- Cover placing an order when the requested order does not exist.

## Reviewer guide

Start with:
- `src/main/java/example/orders/OrderController.java`: the controller's missing-order response handler
- `src/test/java/example/orders/OrderServiceTest.java`: the missing-order case for placing an order

What matters:
- Confirm `OrderNotFoundException` is translated to HTTP 404 by the controller.

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: covers placing an order for a missing order
- Commit `4dca62a` Cover the missing order case: covers the missing order case

## Risk and rollback

**Risk: low.** The change only maps a missing-order exception to a not-found response.

**Rollback:** Revert the merge; no data changes.
