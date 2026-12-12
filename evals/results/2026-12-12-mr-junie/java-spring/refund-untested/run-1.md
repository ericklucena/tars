## Summary

Add an endpoint to refund an order and persist the refund amount.

## Ticket

No ticket key found in the branch name or the commits.

## Changes

**Order refunds**
- `POST /{id}/refund` records a refund for the order total and marks the order as refunded.
- A new repository stores refund amounts in the refund table.

**Order service**
- Cache loaded orders and calculate refundable totals across a page of orders.

## Reviewer guide

Start with:
- `src/main/java/example/orders/OrderService.java`: review refund persistence, status updates, and order caching
- `src/main/resources/db/migration/V3__refunds.sql`: check the refund table schema

What matters:
- Check that cached orders do not become stale after order status changes.
- Check whether refundable totals should include all listed orders and how their totals relate to order.total().

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: medium.** Refunds persist financial amounts and change order status.

**Rollback:** Revert the change and provide a follow-up migration if the refund table has been deployed or populated.

## Migrations and deployment

Apply the V3__refunds.sql migration to create the refund table.
