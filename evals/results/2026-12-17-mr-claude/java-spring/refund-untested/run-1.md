## Summary

There was no way to refund an order through the API. This adds a refund endpoint that records the refund and marks the order as refunded. It stores the order total as the refunded amount.

## Approach

Before, the order controller had no refund route, and the order status could only move through cancel. Now POST /{id}/refund calls OrderService.refund, which loads the order, inserts a row into the new refund table with the order total, and sets the status to REFUNDED.

The refund table comes from migration V3, with a foreign key to orders. The refund is always the full order total; partial refunds are not supported.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderService.java`: refund() and the new cache in get(): check the order of the insert and the status update
2. `src/main/java/example/orders/OrderController.java`: the new route and its 204 response
3. `src/main/java/example/orders/RefundRepository.java`: the insert and its SQL
4. `src/main/resources/db/migration/V3__refunds.sql`: the new table and its foreign key

What matters:
- get() now caches orders in a plain HashMap that is never cleared, so a cached order can be stale after cancel or refund, and concurrent requests share an unsafe map.
- refund() does not check the current status, so an order that is already refunded or cancelled can be refunded again.

Questions for the reviewer:
- Should refund() reject orders that are cancelled or already refunded?

## Known issues

- refundableTotal() is not called anywhere and prints to stdout.
- No refund status check and no cache invalidation yet.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: medium.** It writes money-related data and changes the order status, and adds a new table.

**Rollback:** Revert the merge. The refund table from V3 stays in the database until it is dropped by hand.
