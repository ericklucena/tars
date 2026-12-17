## Summary

Orders can now be refunded through a dedicated endpoint. The service records the order's total in a new refund table and marks the order as refunded.

## Approach

A POST to `/orders/{id}/refund` loads the order, stores a refund record for its total, and updates its status. The new migration creates the refund table with a reference to the order.

The service also adds a paginated calculation of refundable totals from order items.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderService.java`: Check how the refund record and order status update relate, and how the paginated total is calculated.
2. `src/main/java/example/orders/OrderController.java`: Check the endpoint and its response behavior.
3. `src/main/resources/db/migration/V3__refunds.sql`: Check the new refund table and its order reference.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: medium.** Refund processing writes a financial record and changes order status.

**Rollback:** Revert the change; assess refund records created after deployment before removing the table.

## Migrations and deployment

Apply the V3 migration to create the refund table before serving refund requests.

```mermaid
erDiagram
  t1["orders"]
  t2["refund"] {
    BIGINT id PK
    BIGINT order_id FK
    DECIMAL(12,2) amount
  }
  t2 ||..o{ t1 : "belongs to"
```
