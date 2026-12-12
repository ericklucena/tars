# Test gaps in `refund`

**Test gaps: high 2.** Refund calculation and authorization behavior have no tests.

| | |
|---|---|
| Target | branch `refund` against `main` (`51b3adb..6d94c8b`) |
| Changes | 3 files, +36 -0 |
| Gaps | high 2 |
| Created | 2026-12-12T13:40:10-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · high · Refund endpoint admin authorization is untested

`src/main/java/example/orders/OrderController.java:48-51` · changed

The new refund route is restricted to ADMIN, but there is no controller or security test confirming admins can use it and other roles are denied.

**Code:**

```java
@PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/{id}/refund")
    public BigDecimal refund(@PathVariable long id) {
        return service.refund(id);
```

**Existing tests:** none found that reach this code.

**Suggested tests:**

#### 1. `refundEndpointRequiresAdminRole`

integration · in `src/test/java/example/orders/OrderControllerTest.java`

A request to POST /orders/{id}/refund with an ADMIN principal succeeds and returns the refund amount; a USER principal is forbidden.

### G2 · high · Refund amount and state transition are untested

`src/main/java/example/orders/OrderService.java:48-58` · changed

No test reaches the new refund path, so incorrect line-item totals, status updates, or acceptance of non-placed orders could go unnoticed.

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

- `src/test/java/example/orders/OrderServiceTest.java`: covers place and cancel paths, but does not call refund

**Suggested tests:**

#### 1. `refundsPlacedOrderAndReturnsItemTotal`

unit · in `src/test/java/example/orders/OrderServiceTest.java`

A placed order with multiple items, including quantity greater than one. `refund` returns the sum of each price multiplied by its quantity and updates the order to REFUNDED.

```java
@Test
    void refundsPlacedOrderAndReturnsItemTotal() {
        when(orders.find(7)).thenReturn(Optional.of(order("PLACED")));
        when(items.forOrder(7)).thenReturn(List.of(item()));
        assertEquals(new BigDecimal("40.00"), service.refund(7));
        verify(orders).updateStatus(7, "REFUNDED");
    }
```

#### 2. `refundRefusesAnOrderThatWasNotPlaced`

unit · in `src/test/java/example/orders/OrderServiceTest.java`

An order in NEW status. `refund` throws IllegalStateException and does not update its status.

## Sources

Stacks: java, java-spring

- stack: `tars:profiles/java/concurrency.md`, `tars:profiles/java/correctness.md`, `tars:profiles/java/performance.md`, `tars:profiles/java/security.md`, `tars:profiles/java/tests.md`, `tars:profiles/java-spring/data.md`, `tars:profiles/java-spring/maintainability.md`, `tars:profiles/java-spring/security.md`, `tars:profiles/java-spring/tests.md`, `tars:profiles/java-spring/web.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
