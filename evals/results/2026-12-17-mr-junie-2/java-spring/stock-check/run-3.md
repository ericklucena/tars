## Summary

**Ticket:** SHOP-201

Orders could be marked as placed even when their items were sold out, allowing stock to be oversold. Placement now reserves each item's stock before changing the order status, so an unavailable item prevents the order from being placed.

## Approach

Placement now runs through a dedicated service that checks the order is new, reserves its items using a conditional stock update, then marks it placed and publishes an event. The placement is transactional, so a failed reservation prevents the status change.

**Before**

```mermaid
sequenceDiagram
  actor p1 as Order controller
  participant p2 as Order service
  participant p3 as Order repository
  p1->>p2: Place order
  p2->>p3: Mark order placed
  p2-->>p1: Return order
```

**After**

```mermaid
sequenceDiagram
  actor p1 as Order controller
  participant p2 as Placement service
  participant p3 as Stock service
  participant p4 as Order repository
  participant p5 as Event publisher
  p1->>p2: Place order
  p2->>p3: Reserve items#59; fail if unavailable
  p2->>p4: Mark order placed
  p2-)p5: Publish order placed
  p2-->>p1: Return order
```

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderPlacement.java`: Check the order-state guard and the ordering of reservation, status update, and event publication.
2. `src/main/java/example/orders/StockService.java`: Check that stock is decremented only when enough is available.

Questions for the reviewer:
- Should stock reservation also account for concurrent placement attempts on the same order?

## How it was tested

- Test file `src/test/java/example/orders/OrderPlacementTest.java`: Covers successful placement, a non-new order, and out-of-stock failure.
- Commit `204239d` Test OrderPlacement; mvn test passes: Adds placement tests; commit subject reports mvn test passes.

## Risk and rollback

**Risk: medium.** Order placement now depends on stock records and a transaction spanning reservation and status update.

**Rollback:** Revert the change to restore the previous placement flow.
