## Summary

This adds an endpoint for refunding an order. The service records the order total as a refund and updates the order status to `REFUNDED`.

## Approach

A refund request now loads the order, stores its total in the refund table, and marks the order as refunded. The database migration creates the table and links each refund to its order.

```mermaid
sequenceDiagram
  actor p1 as Client
  participant p2 as Order controller
  participant p3 as Order service
  participant p4 as Refund repository
  participant p5 as Order repository
  p1->>p2: POST /orders/{id}/refund
  p2->>p3: refund(orderId)
  p3->>p5: Load order and update status to REFUNDED
  p3->>p4: Insert refund with order total
  p2-->>p1: 204 No Content
```

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderService.java`: Check the refund operation's status update and recorded amount.
2. `src/main/java/example/orders/RefundRepository.java`: Check how the refund is persisted.
3. `src/main/resources/db/migration/V3__refunds.sql`: Check the refund table and its order relationship.

## How it was tested

No evidence of testing in the changed files or the commit messages.

## Risk and rollback

**Risk: medium.** Refund requests change order status and add persistent financial records.

**Rollback:** Revert the application change; retain the refund table if it contains refund records.

## Migrations and deployment

Apply the database migration that creates the refund table before serving refund requests.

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
  t2 ||..o{ t1 : "belongs to"
```
