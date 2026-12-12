## Summary

Orders can now apply a discount code, capped at 15 percent, when a customer submits it at checkout.

## Ticket

[SHOP-142](https://jira.example.com/browse/SHOP-142)

## Changes

**Order discounts**
- Adds a service that looks up a code, caps the discount at 15 percent, and updates the order total.
- Adds an authenticated POST endpoint at `/orders/{id}/discount` accepting a code.

**Discount lookup**
- Adds a repository lookup for a code's discount percentage.

## Reviewer guide

Start with:
- `src/main/java/example/orders/DiscountService.java`: follow the lookup, cap, and order-total update
- `src/main/java/example/orders/DiscountRepository.java`: check how discount codes are queried
- `src/main/java/example/orders/DiscountController.java`: check the endpoint and access restriction

What matters:
- Check that discount-code lookup safely handles the supplied code.
- Check behavior for lookup failures and ensure the order total is not unexpectedly changed.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: percentage application, 15 percent cap, and unknown code
- Commit `6f660da` Add DiscountService tests; mvn test passes: added DiscountService tests; commit subject reports `mvn test` passes

## Risk and rollback

**Risk: medium.** This changes order totals based on externally supplied discount codes.

**Rollback:** Revert the merge; no data migration is included.
