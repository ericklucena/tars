## Summary

**Ticket:** [SHOP-142](https://jira.example.com/browse/SHOP-142)

This adds a way for signed-in users to apply a discount code to an order. The service looks up the code, applies its percentage up to a 15% maximum, and updates the order total; unknown codes leave the total unchanged.

## Approach

A user can submit a code to the order discount endpoint. The service loads the order and percentage, caps the discount at 15%, updates the stored total, and returns the refreshed order. An unknown code resolves to no discount.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/DiscountService.java`: Check the discount cap, update flow, and fallback behavior.
2. `src/main/java/example/orders/DiscountRepository.java`: Check how the code and percentage are read from storage.
3. `src/main/java/example/orders/DiscountController.java`: Check the endpoint and its authorization.

What matters:
- Confirm discount codes cannot produce unintended totals or updates.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: Covers percentage application, the 15% cap, and an unknown code.
- Commit `6f660da` Add DiscountService tests; mvn test passes: Adds DiscountService tests; commit subject reports mvn test passes.

## Risk and rollback

**Risk: medium.** This changes order totals based on externally supplied discount codes.

**Rollback:** Revert the change; no schema migration is included.
