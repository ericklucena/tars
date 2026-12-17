## Summary

**Ticket:** [SHOP-142](https://jira.example.com/browse/SHOP-142)

Checkout now supports applying a discount code to an order. The new endpoint looks up the code, applies its percentage up to a 15% cap, and returns the order; unknown codes leave the total unchanged.

## Approach

A signed-in user can submit a code for an order through the new discount endpoint. The service loads the order, gets the code's percentage, caps the reduction at 15%, saves the adjusted total, and reloads the order.

If the code is unknown, the service treats its discount as zero. If an exception occurs during processing, it returns the original order.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/DiscountService.java`: Check the discount calculation, cap, and behavior on errors.
2. `src/main/java/example/orders/DiscountRepository.java`: Check how the code is looked up in the database.
3. `src/main/java/example/orders/DiscountController.java`: Check the endpoint and its access restriction.

What matters:
- Check that discount codes are safely bound in the database query.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: Covers percentage application, the 15% cap, and unknown codes.
- Commit `6f660da` Add DiscountService tests; mvn test passes: Adds DiscountService tests; commit subject reports mvn test passes.

## Risk and rollback

**Risk: medium.** The new endpoint updates order totals based on a database lookup of user-supplied codes.

**Rollback:** Revert the change to remove the discount endpoint and its service and repository.
