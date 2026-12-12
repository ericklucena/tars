## Summary

This adds an order refund endpoint, persists refund amounts, and introduces a database table for refunds.

## Ticket

No ticket key found in the branch name or the commits.

## Changes

**Order refunds**
- `OrderController` exposes `POST /{id}/refund` and returns no content.
- `OrderService` records the order total as a refund and updates the order status to `REFUNDED`.
- `RefundRepository` inserts refund records into the database.

**Order totals**
- `OrderService` caches loaded orders and calculates refundable totals across paginated orders.

## Reviewer guide

Start with:
- `src/main/java/example/orders/OrderController.java`: the refund endpoint entry point
- `src/main/java/example/orders/OrderService.java`: refund persistence, status update, and order total calculation
- `src/main/resources/db/migration/V3__refunds.sql`: the new refund table schema

What matters:
- Check refund eligibility and whether repeated requests can create multiple refunds.
- Check whether the in-memory order cache remains consistent after status updates.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: medium.** Refund processing changes order state and adds a database migration.

**Rollback:** Revert the merge and handle the refund table through the database rollback process.

## Migrations and deployment

Apply the V3__refunds.sql migration to create the refund table.
