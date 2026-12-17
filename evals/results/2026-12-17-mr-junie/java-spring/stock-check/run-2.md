## Summary

**Ticket:** SHOP-201

Orders could be placed without checking whether their items were still available, allowing sold-out stock to be oversold. Placement now reserves stock before marking an order as placed, and rejects the order when any requested quantity is unavailable.

## Approach

Order placement now runs through a dedicated transactional flow. It loads the order, accepts only new orders, reserves each item's quantity with a conditional stock update, then changes the status and publishes an order-placed event.

If stock cannot be reserved, placement fails before the status change; the transaction keeps the stock reservation and order update together.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderPlacement.java`: Check the placement sequence, status guard, and transaction boundary.
2. `src/main/java/example/orders/StockService.java`: Check how available quantities are guarded and out-of-stock items are rejected.
3. `src/test/java/example/orders/OrderPlacementTest.java`: Review coverage of successful placement and failure paths.

What matters:
- Confirm the transaction makes the multi-item reservation and order status update atomic when a later item is unavailable.

## How it was tested

- Test file `src/test/java/example/orders/OrderPlacementTest.java`: Covers successful placement, rejecting an already placed order, and stock reservation failure.
- Commit `204239d` Test OrderPlacement; mvn test passes: Adds OrderPlacement tests; commit subject reports `mvn test` passes.

## Risk and rollback

**Risk: medium.** Placement now depends on stock reservation and transaction behavior across every order item.

**Rollback:** Revert the change to restore the previous order placement flow.
