## Summary

**Ticket:** [SHOP-142](https://jira.example.com/browse/SHOP-142)

Orders can now receive a discount code through a user-authenticated checkout endpoint. The service looks up the code, applies its percentage up to a 15% cap, and updates the order total; an unknown code leaves the total unchanged.

## Approach

A new endpoint accepts a discount code for an order and delegates the calculation to a service. The service retrieves the order and discount percentage, caps the reduction at 15%, updates the stored total, and returns the refreshed order. If no matching code exists, it applies no reduction.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/DiscountService.java`: Check the discount calculation, cap, and behavior when a lookup or update fails.
2. `src/main/java/example/orders/DiscountRepository.java`: Check how the discount code is used in the database lookup.
3. `src/main/java/example/orders/DiscountController.java`: Check the endpoint and its authorization.

What matters:
- Check that discount-code lookup safely handles user-supplied codes.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: Covers percentage application, the 15% cap, and an unknown code.
- Commit `6f660da` Add DiscountService tests; mvn test passes: Adds DiscountService tests; commit subject reports mvn test passes.

## Risk and rollback

**Risk: medium.** Applying discounts changes persisted order totals, and the lookup uses a user-supplied code.

**Rollback:** Revert the change to remove the endpoint and discount service.
