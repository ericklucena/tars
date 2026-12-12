## Summary

Orders need a way to apply discount codes at checkout. This adds an order endpoint that looks up a code, caps its discount at 15%, and updates the order total.

## Ticket

[SHOP-142](https://jira.example.com/browse/SHOP-142)

## Changes

**Order discounts**
- Adds an authenticated endpoint for applying a discount code to an order.
- Looks up discount percentages and applies them to order totals, with a 15% cap and unchanged totals for unknown codes.

## Reviewer guide

Start with:
- `src/main/java/example/orders/DiscountService.java`: follow the discount lookup, cap, and order total update
- `src/main/java/example/orders/DiscountRepository.java`: check how discount codes are queried
- `src/main/java/example/orders/DiscountController.java`: review endpoint and authorization

What matters:
- Check that discount codes are safely bound in the SQL query.
- Check behavior when discount lookup or total update fails.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: percentage application, 15% cap, and unknown code
- Commit `6f660da` Add DiscountService tests; mvn test passes: adds DiscountService tests and names a passing Maven test run

## Risk and rollback

**Risk: medium.** Discount handling changes order totals at checkout.

**Rollback:** Revert the merge; no schema changes are included.
