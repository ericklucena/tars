## Summary

**Ticket:** [SHOP-142](https://jira.example.com/browse/SHOP-142)

This adds a way for signed-in users to apply a discount code to an order. The order total is reduced by the code's percentage, with discounts capped at 15%; unknown codes leave the total unchanged.

## Approach

A protected order endpoint accepts the code and delegates to a service that loads the order, looks up the code's percentage, calculates the capped reduction, and stores the updated total. If the lookup or update fails, the service returns the original order.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/DiscountService.java`: Check the discount calculation, cap, and error fallback.
2. `src/main/java/example/orders/DiscountRepository.java`: Check how the discount code is used in the database lookup.
3. `src/main/java/example/orders/DiscountController.java`: Check the authenticated endpoint and request parameter.

What matters:
- In DiscountRepository, verify that the code lookup cannot interpret user input as SQL.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: Covers a regular discount, the 15% cap, and an unknown code.

## Risk and rollback

**Risk: medium.** Applying a discount changes persisted order totals.

**Rollback:** Revert the merge; no schema changes are included.
