## Summary

**Ticket:** SHOP-201

Sold-out items could still be oversold: an order for an item with no stock left could be placed anyway. Placing an order now reserves the stock of every item first, and refuses the order when any item is short.

## Approach

Before, placing an order only changed its status to PLACED, and the stock was never looked at. Now the placement reserves each item's quantity with one conditional update per SKU, in the same transaction as the status change. If any SKU has too little left, the reserve fails and the order stays NEW.

The placement logic moved out of OrderService into a new OrderPlacement service, so the stock reserve and the status change share one transaction, and the controller calls the new service directly. Placing an order that is no longer NEW is still refused.

**Before**

```mermaid
sequenceDiagram
  actor p1 as Client
  participant p2 as OrderController
  participant p3 as OrderService
  participant p4 as Database
  p1->>p2: POST /orders/{id}/place
  p2->>p3: place(id)
  p3->>p4: UPDATE status = PLACED
  p4-->>p3: ok
  p3-->>p2: Order
```

**After**

```mermaid
sequenceDiagram
  actor p1 as Client
  participant p2 as OrderController
  participant p3 as OrderPlacement
  participant p4 as StockService
  participant p5 as Database
  p1->>p2: POST /orders/{id}/place
  p2->>p3: place(id)
  p3->>p4: reserve(items)
  p4->>p5: UPDATE stock WHERE available #gt;= qty, per SKU
  p5-->>p4: rows changed
  p4-->>p3: 0 rows: out of stock, throw
  p3->>p5: UPDATE status = PLACED
  p3-->>p2: Order
```

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderPlacement.java`: the order of the checks: status first, then stock, then the status change, all in one transaction
2. `src/main/java/example/orders/StockService.java`: the conditional update that refuses a sale the stock cannot cover
3. `src/main/java/example/orders/OrderController.java`: the endpoint now calls the new placement service

Can be skipped:
- `src/main/java/example/orders/OrderPlaced.java`: a plain event record with no behaviour

What matters:
- The stock reserve and the status change must stay in one transaction, so a failed reserve leaves the order NEW.
- The reserve must stay one conditional update per item, so two orders cannot both take the last unit.

Questions for the reviewer:
- Should an out-of-stock order get its own error reply instead of a plain IllegalStateException?

## How it was tested

- Test file `src/test/java/example/orders/OrderPlacementTest.java`: a new order is placed, a placed order is refused, an out-of-stock order stays NEW
- Test file `src/test/java/example/orders/OrderServiceTest.java`: the place test is removed with the method it covered
- Commit `204239d` Test OrderPlacement; mvn test passes: adds the OrderPlacement tests and records a passing mvn test run

## Risk and rollback

**Risk: medium.** It changes how every order is placed and reduces stock in the database.

**Rollback:** Revert the merge. Stock already reduced by orders placed meanwhile stays reduced and needs a manual correction.
