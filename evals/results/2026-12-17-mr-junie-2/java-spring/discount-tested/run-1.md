## Summary

**Ticket:** [SHOP-142](https://jira.example.com/browse/SHOP-142)

This adds a way for signed-in users to apply discount codes to their orders. The discount is calculated from the code's percentage and capped at 15%, while an unknown code leaves the order total unchanged.

## Approach

A signed-in user can submit a code for an order through a new endpoint. The service looks up the code's percentage, applies no more than a 15% reduction to the current total, saves the new total, and returns the order; missing codes leave the total unchanged.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/DiscountService.java`: Check the discount calculation, cap, and handling of lookup failures.
2. `src/main/java/example/orders/DiscountRepository.java`: Check how the code and its percentage are retrieved.
3. `src/main/java/example/orders/DiscountController.java`: Check the endpoint and its access restriction.

What matters:
- Check that discount-code lookup safely handles user-supplied input.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: Covers percentage application, the 15% cap, and an unknown code.
- Commit `6f660da` Add DiscountService tests; mvn test passes: Adds DiscountService tests; commit subject reports mvn test passes.

## Risk and rollback

**Risk: medium.** Applying a discount changes the persisted order total.

**Rollback:** Revert the change; no schema migration is included.
