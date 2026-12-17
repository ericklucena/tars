## Summary

**Ticket:** [SHOP-142](https://jira.example.com/browse/SHOP-142)

This adds a way for signed-in users to apply a discount code to an order. The service looks up the code's percentage, caps the discount at 15%, updates the order total, and returns the refreshed order; unknown codes leave the total unchanged.

## Approach

A signed-in user can now submit a discount code for an order through a dedicated endpoint. The service fetches the order and code percentage, applies the capped discount, persists the new total, and fetches the updated order; if the code is unknown, the percentage defaults to zero.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/DiscountService.java`: Check the discount cap, total update, and fallback behaviour.
2. `src/main/java/example/orders/DiscountRepository.java`: Check how the submitted code is used in the database lookup.
3. `src/main/java/example/orders/DiscountController.java`: Check the endpoint and its authorization requirement.

What matters:
- Ensure the discount code lookup cannot alter the SQL query through user input.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: Covers percentage application, the 15% cap, and an unknown code.
- Commit `6f660da` Add DiscountService tests; mvn test passes: Adds DiscountService tests; commit subject reports Maven tests pass.

## Risk and rollback

**Risk: medium.** This changes how order totals are updated from a user-submitted code.

**Rollback:** Revert the change; no schema changes are included.
