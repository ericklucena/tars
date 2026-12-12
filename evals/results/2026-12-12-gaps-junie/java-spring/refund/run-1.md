# Test gaps in `refund`

**Test gaps: high 1 · medium 1.** Order refunds and their admin-only endpoint have no tests.

| | |
|---|---|
| Target | branch `refund` against `main` (`51b3adb..6d94c8b`) |
| Changes | 3 files, +36 -0 |
| Gaps | high 1 · medium 1 |
| Created | 2026-12-12T13:39:37-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · high · Refund returns the item total and marks the order refunded

`src/main/java/example/orders/OrderService.java:48-58` · changed

The new refund path computes a sum from each item's price and quantity and changes the order status. No test exercises the successful path, so an incorrect refund amount or missing status update would go undetected.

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

- `src/test/java/example/orders/OrderServiceTest.java`: covers placement and cancellation, but has no refund test

**Suggested tests:**

#### 1. `refundsPlacedOrderAndReturnsItemTotal`

unit · in `src/test/java/example/orders/OrderServiceTest.java`

Given a placed order with items whose prices and quantities produce a known sum, `refund` returns that sum and updates the order status to `REFUNDED`.

```java
@Test
void refundsPlacedOrderAndReturnsItemTotal() {
    when(orders.find(7)).thenReturn(Optional.of(order("PLACED")));
    when(items.forOrder(7)).thenReturn(List.of(item()));
    assertEquals(new BigDecimal("40.00"), service.refund(7));
    verify(orders).updateStatus(7, "REFUNDED");
}
```

#### 2. `refundRefusesOrderThatWasNotPlaced`

unit · in `src/test/java/example/orders/OrderServiceTest.java`

Given an order with status `NEW`, `refund` throws `IllegalStateException` and does not update its status.

#### 3. `refundsMultipleItemsAndQuantities`

unit · in `src/test/java/example/orders/OrderServiceTest.java`

Given multiple order items with differing quantities and decimal prices, `refund` returns the exact sum of each price multiplied by its quantity.

### G2 · medium · Refund endpoint enforces admin authorization

`src/main/java/example/orders/OrderController.java:48-51` · changed

The new controller mapping delegates the refund operation under an ADMIN role restriction, but no test exercises the endpoint or verifies its authorization boundary.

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

Invoke `POST /orders/{id}/refund` as a USER and verify access is denied; invoke it as an ADMIN and verify the response contains the service's refund amount.

## Sources

Stacks: java, java-spring

- stack: `tars:profiles/java/concurrency.md`, `tars:profiles/java/correctness.md`, `tars:profiles/java/performance.md`, `tars:profiles/java/security.md`, `tars:profiles/java/tests.md`, `tars:profiles/java-spring/data.md`, `tars:profiles/java-spring/maintainability.md`, `tars:profiles/java-spring/security.md`, `tars:profiles/java-spring/tests.md`, `tars:profiles/java-spring/web.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
