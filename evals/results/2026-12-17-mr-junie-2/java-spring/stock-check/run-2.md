## Summary

**Ticket:** SHOP-201

Orders could be placed without checking inventory, allowing sold-out items to be oversold. Placement now reserves each item's stock before marking the order placed, and rejects the order when stock is unavailable.

## Approach

Previously, placing an order only changed its status. Now the placement flow confirms the order is new, atomically decrements available stock only when enough remains, then marks the order placed and publishes an event. The work runs in one transaction so a failed reservation does not leave the order placed.

**Before**

```mermaid
sequenceDiagram
  actor p1 as Order controller
  participant p2 as Order service
  participant p3 as Order repository
  p1->>p2: Place order
  p2->>p3: Set status to placed
```

**After**

```mermaid
sequenceDiagram
  actor p1 as Order controller
  participant p2 as Order placement
  participant p3 as Order service
  participant p4 as Stock service
  participant p5 as Order repository
  participant p6 as Event publisher
  p1->>p2: Place order
  p2->>p3: Load order
  p2->>p4: Reserve item quantities
  p4->>p4: Decrement only if enough stock remains
  p2->>p5: Set status to placed
  p2-)p6: Publish order placed
```

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderPlacement.java`: Check the order-state guard and the order in which reservation, status update, and event publication occur.
2. `src/main/java/example/orders/StockService.java`: Check that stock is decremented only when the requested quantity is available.
3. `src/test/java/example/orders/OrderPlacementTest.java`: See coverage for successful placement, already-placed orders, and insufficient stock.

## How it was tested

- Test file `src/test/java/example/orders/OrderPlacementTest.java`: Covers successful reservation and placement, repeated placement, and out-of-stock rejection.
- Commit `204239d` Test OrderPlacement; mvn test passes: Added OrderPlacement tests; commit subject reports mvn test passes.

## Risk and rollback

**Risk: medium.** Order placement now changes inventory as well as order status.

**Rollback:** Revert the change to restore placement without stock reservation.
