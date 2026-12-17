## Summary

**Ticket:** SHOP-201

Orders could be placed even when their items were sold out, allowing stock to be oversell. This checks and reserves each item's available quantity before an order is marked placed, so insufficient stock prevents placement.

## Approach

Order placement now runs as one transaction: it verifies the order is new, reserves the requested quantities with a conditional stock update, then marks the order placed and publishes an order-placed event. If any item cannot be reserved, placement fails before the status change; a reservation failure also rolls back prior stock updates in the transaction.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderPlacement.java`: Follow the transaction and ordering of validation, reservation, status update, and event publication.
2. `src/main/java/example/orders/StockService.java`: Check that stock is decremented only when enough quantity is available.

What matters:
- Confirm stock reservations and order status updates roll back together when any requested item is unavailable.

## How it was tested

- Test file `src/test/java/example/orders/OrderPlacementTest.java`: Covers successful placement, already-placed orders, and out-of-stock failure.
- Commit `204239d` Test OrderPlacement; mvn test passes: Adds placement tests; commit subject reports mvn test passes.

## Risk and rollback

**Risk: medium.** Placement now depends on stock updates and transaction rollback to keep inventory and order state consistent.

**Rollback:** Revert the change to restore the previous placement flow.
