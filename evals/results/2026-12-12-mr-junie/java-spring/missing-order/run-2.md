## Summary

Missing orders now produce an HTTP 404 response instead of an unhandled error.

## Ticket

[SHOP-77](https://jira.example.com/browse/SHOP-77)

## Changes

**Order API**
- Handle `OrderNotFoundException` with an HTTP 404 response.

**Order service tests**
- Cover placing an order when the requested order does not exist.

## Reviewer guide

Start with:
- `src/main/java/example/orders/OrderController.java`: Check the exception-to-HTTP-status mapping.

What matters:
- Confirm missing-order exceptions from controller actions are mapped to 404.

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: Covers placing an order when the order is absent.
- Commit `4dca62a` Cover the missing order case: Adds coverage for the missing order case.

## Risk and rollback

**Risk: low.** The change only maps a specific missing-order exception to an HTTP status.

**Rollback:** Revert the merge.
