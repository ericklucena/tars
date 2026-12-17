## Summary

**Ticket:** [SHOP-142](https://jira.example.com/browse/SHOP-142)

This adds applying a discount code to an order at checkout. A POST endpoint takes the order id and the code, and lowers the order total by the code's percentage, never by more than 15%.

## Approach

Before, an order total could not change after it was created. Now the endpoint hands the code to the discount service, which looks up the code's percentage, caps it at 15%, and writes the reduced total back to the order. It returns the updated order.

An unknown code leaves the total as it was. The 15% cap is set in the service, not in the lookup, so any future caller gets the same limit.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/DiscountRepository.java`: the code lookup: the SQL is built by joining the code into the string
2. `src/main/java/example/orders/DiscountService.java`: the discount arithmetic, the 15% cap and the catch-all that returns the order unchanged

Can be skipped:
- `src/main/java/example/orders/DiscountController.java`: endpoint wiring only

What matters:
- The percentage lookup builds its SQL by joining the raw code into the string; it needs a bound parameter.
- The service catches every exception and returns the order unchanged, so a failed update looks like a success to the caller.
- The endpoint checks the role only; nothing checks that the order belongs to the caller.

Questions for the reviewer:
- Should a code that fails to apply return an error instead of the unchanged order?
- Should the 15% cap be set per code rather than for every code?

## Known issues

- Exceptions while applying a discount are swallowed and the order is returned unchanged.
- The order is not checked against the caller.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: a code percentage, the 15% cap and an unknown code
- Commit `6f660da` Add DiscountService tests; mvn test passes: added the DiscountService tests; the commit message says mvn test passes

## Risk and rollback

**Risk: high.** It changes order totals on the checkout path, and the code lookup takes raw input into its SQL.

**Rollback:** Revert the merge. Orders already changed keep their reduced total; there is no schema change.
