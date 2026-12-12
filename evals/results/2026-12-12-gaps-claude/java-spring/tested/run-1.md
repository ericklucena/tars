# Test gaps in `tested`

**Test gaps: low 1.** The new count() is tested for two orders only; an empty repository is not covered.

| | |
|---|---|
| Target | branch `tested` against `main` (`51b3adb..7035f21`) |
| Changes | 2 files, +10 -0 |
| Gaps | low 1 |
| Created | 2026-12-12T13:40:06-06:00 · TARS 0.0.0 · schema 1.0 |

## Gaps

### G1 · low · count() on an empty repository is not checked

`src/main/java/example/orders/OrderService.java:27-29` · changed

`count` returns the size of the list the repository gives back. The only test uses two orders, so a zero result, which is the first thing a new shop sees, is not checked.

**Code:**

```java
return orders.list(0, Integer.MAX_VALUE).size();
```

**Existing tests:**

- `src/test/java/example/orders/OrderServiceTest.java`: countIsTheNumberOfOrders covers two orders only

**Suggested tests:**

#### 1. `countIsZeroWhenThereAreNoOrders`

unit · in `src/test/java/example/orders/OrderServiceTest.java`

The repository lists no orders for page 0 with the maximum size. `count()` returns 0.

## Sources

Stacks: java, java-spring

- stack: `tars:profiles/java/concurrency.md`, `tars:profiles/java/correctness.md`, `tars:profiles/java/performance.md`, `tars:profiles/java/security.md`, `tars:profiles/java/tests.md`, `tars:profiles/java-spring/data.md`, `tars:profiles/java-spring/maintainability.md`, `tars:profiles/java-spring/security.md`, `tars:profiles/java-spring/tests.md`, `tars:profiles/java-spring/web.md`
- baseline: `tars:profiles/baseline/correctness.md`, `tars:profiles/baseline/general.md`, `tars:profiles/baseline/maintainability.md`, `tars:profiles/baseline/performance.md`, `tars:profiles/baseline/security.md`, `tars:profiles/baseline/tests.md`
