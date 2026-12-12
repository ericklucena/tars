## Summary

Adds an endpoint and persistence for refunding orders, along with a refundable-total calculation.

## Ticket

No ticket key found in the branch name or the commits.

## Changes

**Order refunds**
- `OrderController` exposes a refund endpoint that returns no content.
- `OrderService` records the order total as a refund and updates the order status.
- `RefundRepository` persists refund amounts, backed by a new refund-table migration.

**Order service**
- Caches orders returned by `get`.
- Calculates a refundable total across paginated orders.

## Reviewer guide

Start with:
- `src/main/java/example/orders/OrderService.java`: the refund flow and added total calculation
- `src/main/java/example/orders/OrderController.java`: the HTTP endpoint for refunds
- `src/main/resources/db/migration/V3__refunds.sql`: the schema supporting refund persistence

What matters:
- Check that refunding an order is allowed only in valid order states and cannot create duplicate refunds.
- Check cache consistency when an order's status changes.
- Check that `refundableTotal` uses the intended order total and handles pagination as expected.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: medium.** Refund operations change order status and add financial records, and the migration adds a required table.

**Rollback:** Revert the merge and apply a database rollback for the refund-table migration if it has been deployed.

## Migrations and deployment

Apply the V3 migration to create the refund table before serving refund requests.
