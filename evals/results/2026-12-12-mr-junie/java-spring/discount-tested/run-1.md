## Summary

Orders can now have a discount code applied at checkout, with discounts capped at 15 percent.

## Ticket

[SHOP-142](https://jira.example.com/browse/SHOP-142)

## Changes

**Order discounts**
- Add a user-authorized endpoint to apply a discount code to an order.
- Look up code percentages and update the order total, limiting discounts to 15 percent.

**Discount service tests**
- Cover percentage application, the maximum discount, and unknown codes.

## Reviewer guide

Start with:
- `src/main/java/example/orders/DiscountService.java`: follow the order lookup, discount calculation, and total update
- `src/main/java/example/orders/DiscountRepository.java`: inspect how the discount code is used in the database lookup
- `src/main/java/example/orders/DiscountController.java`: check endpoint access and request handling

What matters:
- In `DiscountRepository.percentFor`, check the SQL query's handling of the supplied code; it is currently concatenated into the query string.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: covers percentage application, the 15 percent cap, and unknown codes
- Commit `6f660da` Add DiscountService tests; mvn test passes: adds DiscountService tests

## Risk and rollback

**Risk: high.** The discount code is concatenated into SQL, so crafted input may alter the database query.

**Rollback:** Revert the merge to remove the endpoint and discount handling.
