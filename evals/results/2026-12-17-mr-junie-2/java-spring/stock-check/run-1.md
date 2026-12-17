## Summary

**Ticket:** SHOP-201

Without a stock check, customers could place orders for sold-out items, leading to overselling. This change reserves stock before marking an order as placed, and rejects placement when any item is unavailable.

## Approach

Placement now runs through a transactional operation that accepts only new orders. It conditionally reduces each item's available quantity, then updates the order status and publishes an order-placed event; if a reservation fails, the transaction does not complete the placement.

```mermaid
sequenceDiagram
  actor p1 as Client
  participant p2 as OrderController
  participant p3 as OrderPlacement
  participant p4 as StockService
  participant p5 as OrderRepository
  participant p6 as Event publisher
  p1->>p2: Place order
  p2->>p3: Place order
  p3->>p4: Reserve each item's available quantity
  p4-->>p3: Reservation succeeds or fails
  p3->>p5: Mark order placed
  p3-)p6: Publish OrderPlaced
  p2-->>p1: Return order
```

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderPlacement.java`: Check the new-order guard and the order of reservation, status update, and event publication.
2. `src/main/java/example/orders/StockService.java`: Check that inventory is decremented only when enough stock remains.
3. `src/test/java/example/orders/OrderPlacementTest.java`: Review coverage for success, duplicate placement, and out-of-stock cases.

What matters:
- Confirm failed stock reservations leave the order unplaced and the transaction rolls back inventory changes.

## How it was tested

- Test file `src/test/java/example/orders/OrderPlacementTest.java`: Covers successful placement, refusing already-placed orders, and out-of-stock behavior.
- Commit `204239d` Test OrderPlacement; mvn test passes: Adds OrderPlacement tests; commit subject reports `mvn test` passes.

## Risk and rollback

**Risk: medium.** Order placement now changes inventory as well as order status, so transaction behavior is important to avoid inconsistent stock.

**Rollback:** Revert the merge; no schema changes are included.
