## Summary

An order can be refunded only by calling the service directly, so there is no way to refund it over HTTP. This adds a refund endpoint that records the refund and marks the order as refunded.

## Approach

Before, an order could be cancelled but not refunded. Now POST /{id}/refund calls OrderService.refund, which reads the order, inserts a row in a new refund table with the order total, and sets the order status to REFUNDED.

The refund table comes from migration V3, which adds it with a foreign key to the orders table and a two-decimal amount.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderService.java`: refund() and the new get() cache; the refund reads the total through get(), so the cache matters here
2. `src/main/java/example/orders/RefundRepository.java`: the insert and the amount type
3. `src/main/resources/db/migration/V3__refunds.sql`: the table, the foreign key and the decimal precision

Can be skipped:
- `src/main/java/example/orders/OrderController.java`: one endpoint that delegates to the service

What matters:
- The order cache in OrderService is a plain HashMap shared by all requests and is never cleared, so a refund can read a stale total or status.
- refund() does not check the order's current status, so a cancelled or already refunded order can be refunded again.
- refundableTotal() prints to standard output and is not called from anywhere in this change.

Questions for the reviewer:
- Should a refund be allowed for an order that was cancelled or already refunded?

## Known issues

- The order cache has no invalidation and is not thread-safe.
- refundableTotal() sums every item of every order on a page with one query per order.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: medium.** It adds a new table and an endpoint that changes order status, and nothing in the change tests it.

**Rollback:** Revert the commit and drop the refund table with a new migration; the migration file alone cannot be undone in place.
