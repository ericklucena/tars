## Summary

Orders can now be refunded through a dedicated endpoint. The service records the order total as a refund and marks the order as refunded.

## Approach

A refund request loads the order, stores its total in a new refund record, and updates the order status to REFUNDED. The new migration creates the refund table with a required reference to the order.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderService.java`: Check the refund record creation and order status update.
2. `src/main/java/example/orders/RefundRepository.java`: Check how the refund amount is persisted.
3. `src/main/resources/db/migration/V3__refunds.sql`: Check the new refund table and its order reference.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: medium.** Refund requests change order state and create financial records.

**Rollback:** Revert the change and apply a follow-up migration to remove the refund table if it has been deployed.

## Migrations and deployment

Apply the V3__refunds.sql migration to create the refund table before serving refund requests.

```mermaid
erDiagram
  t1["orders"] {
    BIGINT id PK
  }
  t2["refund"] {
    BIGINT id PK
    BIGINT order_id FK
    DECIMAL(12,2) amount
  }
  t2 }|..|| t1 : "belongs to"
```
