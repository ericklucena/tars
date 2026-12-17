## Summary

**Ticket:** [SHOP-142](https://jira.example.com/browse/SHOP-142)

This adds a way to apply a discount code to an order at checkout. The code lowers the order total by its percentage, and the discount is capped at 15%, so a code can never take more than that off.

## Approach

Before, an order total could not be changed by a discount code. Now a POST to the order's discount endpoint takes the code, looks up its percentage, and writes the reduced total back to the order before returning it.

An unknown code leaves the total as it was and returns the order, rather than returning an error. That keeps the checkout going when a code is mistyped, and is the behaviour the tests pin down.

```mermaid
sequenceDiagram
  actor p1 as Client
  participant p2 as DiscountController
  participant p3 as DiscountService
  participant p4 as OrderService
  participant p5 as DiscountRepository
  participant p6 as OrderRepository
  p1->>p2: POST /orders/{id}/discount?code=
  p2->>p3: applyDiscount(id, code)
  p3->>p4: get(id)
  p3->>p5: percentFor(code)
  p3->>p6: updateTotal(id, discounted)
  p3->>p4: get(id)
  p3-->>p2: Order
  Note over p3: Any exception returns the order unchanged
```

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/DiscountService.java`: the discount arithmetic, the 15% cap, and the catch that returns the order unchanged
2. `src/main/java/example/orders/DiscountRepository.java`: the code lookup: the query is built by joining the code into the SQL string
3. `src/main/java/example/orders/DiscountController.java`: the endpoint and its role check

What matters:
- The code lookup in DiscountRepository joins the code into the SQL string; it must use a bound parameter before merge.
- applyDiscount catches every exception and returns the order unchanged, so a failed update looks like a successful one.
- The 15% cap is applied in DiscountService; confirm it is the intended limit.

Questions for the reviewer:
- Should an unknown code return an error instead of the unchanged order?
- Should the 15% cap live in configuration rather than in code?

## Known issues

- The code lookup is built by string concatenation and is not yet parameterised.
- Errors in applyDiscount are swallowed, so a failed total update is not reported.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: a percentage, the 15% cap, and an unknown code; covers the service only
- Commit `6f660da` Add DiscountService tests; mvn test passes: adds the DiscountService tests and runs mvn test

## Risk and rollback

**Risk: high.** It changes order totals at checkout, and the code lookup is not yet safe against SQL injection.

**Rollback:** Revert the merge. Orders already repriced keep their new total, so those need a manual fix.
