# Test gaps in `tested`

**Test gaps: medium 1.** The count test does not exercise the SQL-backed order repository.

| | |
|---|---|
| Target | branch `tested` against `main` (`51b3adb..7035f21`) |
| Changes | 2 files, +10 -0 |
| Gaps | medium 1 |
| Created | 2026-12-12T13:42:34-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · medium · Order count is not tested against persisted orders

`src/main/java/example/orders/OrderService.java:27-29` · changed

The service test stubs `orders.list(0, Integer.MAX_VALUE)`, so it checks only the returned list size and does not verify that the count operation works with the SQL-backed repository.

**Code:**

```java
public int count() {
        return orders.list(0, Integer.MAX_VALUE).size();
    }
```

**Existing tests:**

- `src/test/java/example/orders/OrderServiceTest.java`: countIsTheNumberOfOrders stubs orders.list and asserts its returned list size; it does not exercise OrderRepository or the database.

**Suggested tests:**

#### 1. `countReturnsNumberOfPersistedOrders`

integration · in `src/test/java/example/orders/OrderServiceTest.java`

Persist two orders using the project's test database and invoke the service with its real repository; `count()` returns 2, then returns 0 after the orders are removed.

## Sources

Stacks: java, java-spring

- stack: `tars:profiles/java/concurrency.md`, `tars:profiles/java/correctness.md`, `tars:profiles/java/performance.md`, `tars:profiles/java/security.md`, `tars:profiles/java/tests.md`, `tars:profiles/java-spring/data.md`, `tars:profiles/java-spring/maintainability.md`, `tars:profiles/java-spring/security.md`, `tars:profiles/java-spring/tests.md`, `tars:profiles/java-spring/web.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
