## Summary

**Ticket:** SHOP-201

Orders could be placed without checking inventory, allowing sold-out items to be oversold. Placement now reserves each item's stock before changing the order status, so an unavailable item prevents the order from being placed.

## Approach

Placement now accepts only new orders and reserves their items with a conditional stock update that succeeds only when enough units are available. If any reservation fails, the transaction aborts before the order status is changed; successful placement marks the order placed and publishes an event.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderPlacement.java`: Check the order status, reservation, and status-update sequence.
2. `src/main/java/example/orders/StockService.java`: Check how stock availability is enforced during reservation.

What matters:
- Confirm a failed reservation rolls back any earlier item reservations in the same order.

## How it was tested

- Test file `src/test/java/example/orders/OrderPlacementTest.java`: Covers successful placement, an already-placed order, and out-of-stock failure.
- Commit `204239d` Test OrderPlacement; mvn test passes: Adds placement tests; commit subject reports `mvn test` passes.

## Risk and rollback

**Risk: medium.** Order placement now depends on inventory updates succeeding transactionally.

**Rollback:** Revert the change to restore the previous order placement flow.
