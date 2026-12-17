## Summary

**Ticket:** SHOP-201

Items that were sold out could still be put into an order and placed, so they were oversold. Placing an order now reserves the stock for every item first, and refuses the order when any item is short, leaving it new.

## Approach

Before, placing an order only set its status to PLACED; nothing looked at stock. Now OrderPlacement runs the placement in one transaction: it reads the order, refuses anything that is not NEW, reserves each item through StockService, then sets the status to PLACED and publishes an OrderPlaced event.

The reservation is one conditional UPDATE per item, which takes stock only when enough is left. Zero rows changed means the item is sold out or another order took the last of it, so the placement throws and rolls back and the order stays NEW. A check in code followed by a separate update would leave a gap between the two statements, which is why the check sits in the update itself.

```mermaid
sequenceDiagram
  actor p1 as Client
  participant p2 as OrderController
  participant p3 as OrderPlacement
  participant p4 as OrderService
  participant p5 as StockService
  participant p6 as OrderRepository
  participant p7 as Database
  participant p8 as ApplicationEventPublisher
  p1->>p2: POST /orders/{id}/place
  p2->>p3: place(id)
  p3->>p4: get(id)
  p4-->>p3: order
  Note over p3: not NEW: throw, nothing changes
  p3->>p5: reserve(items)
  p5->>p7: UPDATE stock ... WHERE available #gt;= qty
  p7-->>p5: rows changed
  Note over p5: 0 rows: throw, the placement rolls back
  p3->>p6: updateStatus(id, PLACED)
  p6->>p7: set status PLACED
  p3-)p8: publishEvent(OrderPlaced)
  p3-->>p2: order
  p2-->>p1: order
```

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderPlacement.java`: the order of the steps: state check, stock reservation, then status change, all in one transaction
2. `src/main/java/example/orders/StockService.java`: the conditional UPDATE is what stops two orders taking the same last unit

Can be skipped:
- `src/main/java/example/orders/OrderController.java`: wiring only: the endpoint now calls OrderPlacement
- `src/main/java/example/orders/OrderPlaced.java`: a plain event record

What matters:
- The stock update and the status change must share one transaction, so a failed reservation leaves the order NEW.
- The returned order is the copy read before the status change, so its status in the response is still NEW, as it was before this change.
- The place method moved from OrderService to OrderPlacement; the old method is gone.

Questions for the reviewer:
- Is reserving stock at placement enough, or should the stock be checked again when the order is paid?

## Known issues

- The SQL in StockService is not tested against a database; the unit tests mock it.
- Nothing in this change listens to the OrderPlaced event yet.

## How it was tested

- Test file `src/test/java/example/orders/OrderPlacementTest.java`: a new order is placed, a placed order is refused, an out-of-stock order stays NEW
- Commit `204239d` Test OrderPlacement; mvn test passes: adds the OrderPlacement tests and records a passing mvn test run

## Risk and rollback

**Risk: medium.** It is the path every order placement takes, and it now refuses orders it used to accept.

**Rollback:** Revert the merge. Stock reserved by orders placed while it was live is not given back by the revert.
