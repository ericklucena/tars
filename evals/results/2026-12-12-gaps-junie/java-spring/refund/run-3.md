# Test gaps in `refund`

**Test gaps: high 1 · medium 1.** Refund calculation, status validation, and admin-only access are untested.

| | |
|---|---|
| Target | branch `refund` against `main` (`51b3adb..6d94c8b`) |
| Changes | 3 files, +36 -0 |
| Gaps | high 1 · medium 1 |
| Created | 2026-12-12T13:40:52-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · high · Refund amount and status transition are untested

`src/main/java/example/orders/OrderService.java:53-58` · changed

No test exercises a successful refund, so the sum of item prices multiplied by quantities and the transition to REFUNDED could regress unnoticed.

**Code:**

```java
BigDecimal amount = BigDecimal.ZERO;
        for (OrderItem item : order.items()) {
            amount = amount.add(item.price().multiply(BigDecimal.valueOf(item.quantity())));
        }
        orders.updateStatus(id, "REFUNDED");
        return amount;
```

**Existing tests:**

- `src/test/java/example/orders/OrderServiceTest.java`: covers place and cancel paths but has no refund test

**Suggested tests:**

#### 1. `refundsPlacedOrderAndReturnsItemTotal`

unit · in `src/test/java/example/orders/OrderServiceTest.java`

A placed order with multiple items and quantities; call `refund`; it returns the sum of each price times quantity and updates the order status to REFUNDED.

```java
@Test
    void refundsPlacedOrderAndReturnsItemTotal() {
        when(orders.find(7)).thenReturn(Optional.of(order("PLACED")));
        when(items.forOrder(7)).thenReturn(List.of(item(), new OrderItem(2, 7, "BOOK", 2, new BigDecimal("10.00"))));
        assertEquals(new BigDecimal("60.00"), service.refund(7));
        verify(orders).updateStatus(7, "REFUNDED");
    }
```

### G2 · medium · Refund rejection and endpoint authorization are untested

`src/main/java/example/orders/OrderService.java:50-52` · changed

The refund service must reject orders that are not placed, and the newly added controller route is restricted to administrators; neither behavior is reached by existing tests.

**Code:**

```java
if (!"PLACED".equals(order.status())) {
            throw new IllegalStateException("Only placed orders can be refunded");
        }
```

**Existing tests:**

- `src/test/java/example/orders/OrderServiceTest.java`: tests rejection of non-placed orders for cancel, but not refund; no controller tests exist

**Suggested tests:**

#### 1. `refundRefusesAnOrderThatWasNotPlaced`

unit · in `src/test/java/example/orders/OrderServiceTest.java`

An order with status NEW; call `refund`; it throws IllegalStateException and does not update the order status.

#### 2. `refundRequiresAdminRole`

integration · in `src/test/java/example/orders/OrderControllerTest.java`

POST to `/orders/{id}/refund` as a non-admin user; the request is denied, while an admin request reaches the service.

## Sources

Stacks: java, java-spring

- stack: `tars:profiles/java/concurrency.md`, `tars:profiles/java/correctness.md`, `tars:profiles/java/performance.md`, `tars:profiles/java/security.md`, `tars:profiles/java/tests.md`, `tars:profiles/java-spring/data.md`, `tars:profiles/java-spring/maintainability.md`, `tars:profiles/java-spring/security.md`, `tars:profiles/java-spring/tests.md`, `tars:profiles/java-spring/web.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
