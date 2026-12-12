# Test gaps in `refund`

**Test gaps: high 1 · medium 2.** The new refund path has no test, so its amount and its status guard are unchecked.

| | |
|---|---|
| Target | branch `refund` against `main` (`51b3adb..6d94c8b`) |
| Changes | 3 files, +36 -0 |
| Gaps | high 1 · medium 2 |
| Created | 2026-12-12T13:39:47-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · high · Refund amount and REFUNDED status are never checked

`src/main/java/example/orders/OrderService.java:47-59` · changed

`refund` sums price times quantity over the order's items and marks the order REFUNDED. Nothing tests the returned amount or the status change, and a wrong sum would refund the wrong money.

**Code:**

```java
amount = amount.add(item.price().multiply(BigDecimal.valueOf(item.quantity())));
```

**Existing tests:** none found that reach this code.

**Suggested tests:**

#### 1. `refundReturnsTheItemTotalAndMarksTheOrderRefunded`

unit · in `src/test/java/example/orders/OrderServiceTest.java`

An order in status PLACED with two items: one at 40.00 x 2 and one at 5.50 x 1. `refund(7)` returns 85.50 and `orders.updateStatus(7, "REFUNDED")` is verified.

```java
@Test
void refundReturnsTheItemTotalAndMarksTheOrderRefunded() {
    when(orders.find(7)).thenReturn(Optional.of(order("PLACED")));
    when(items.forOrder(7)).thenReturn(List.of(
        new OrderItem(1, 7, "LAMP", 2, new BigDecimal("40.00")),
        new OrderItem(2, 7, "CABLE", 1, new BigDecimal("5.50"))));
    assertEquals(new BigDecimal("85.50"), service.refund(7));
    verify(orders).updateStatus(7, "REFUNDED");
}
```

### G2 · medium · The admin refund endpoint has no test of its role check or response

`src/main/java/example/orders/OrderController.java:48-52` · changed

`OrderController.refund` is guarded by `hasRole('ADMIN')` and returns the amount as the response body. No test covers the mapping, the admin-only rule or the return value. The other endpoints in this controller have no controller tests either, so this is the first.

**Code:**

```java
@PreAuthorize("hasRole('ADMIN')")
```

**Existing tests:** none found that reach this code.

**Suggested tests:**

#### 1. `refundIsAdminOnlyAndReturnsTheAmount`

integration · in `src/test/java/example/orders/OrderControllerTest.java`

With @WebMvcTest(OrderController.class) and a mocked OrderService returning 85.50: POST /orders/7/refund as a user with ROLE_ADMIN returns 200 and body 85.50; the same call as ROLE_USER returns 403 and the service is not called.

### G3 · medium · Refund of an order that was not placed is not refused in a test

`src/main/java/example/orders/OrderService.java:50-52` · changed

`refund` throws when the status is not PLACED, but no test reaches that branch. A refund of a NEW or CANCELLED order would go unnoticed if the guard were removed.

**Code:**

```java
throw new IllegalStateException("Only placed orders can be refunded");
```

**Existing tests:**

- `src/test/java/example/orders/OrderServiceTest.java`: cancelRefusesAnOrderThatWasNotPlaced covers the same guard for cancel only

**Suggested tests:**

#### 1. `refundRefusesAnOrderThatWasNotPlaced`

unit · in `src/test/java/example/orders/OrderServiceTest.java`

An order in status NEW. `refund(7)` throws IllegalStateException and `updateStatus` is never called.

## Sources

Stacks: java, java-spring

- stack: `tars:profiles/java/concurrency.md`, `tars:profiles/java/correctness.md`, `tars:profiles/java/performance.md`, `tars:profiles/java/security.md`, `tars:profiles/java/tests.md`, `tars:profiles/java-spring/data.md`, `tars:profiles/java-spring/maintainability.md`, `tars:profiles/java-spring/security.md`, `tars:profiles/java-spring/tests.md`, `tars:profiles/java-spring/web.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
