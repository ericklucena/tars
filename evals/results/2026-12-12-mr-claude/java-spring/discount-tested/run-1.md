## Summary

Customers can enter a discount code when they check out an order. The code's percentage is applied to the order total, capped at 15%. This branch adds the endpoint, the service that computes the new total, and the repository lookup for the code.

## Ticket

[SHOP-142](https://jira.example.com/browse/SHOP-142)

## Changes

**Discount application**
- `DiscountService.applyDiscount` looks up the code's percentage and writes the discounted total to the order.
- The discount is capped at 15% whatever the code says.
- An unknown code leaves the order total unchanged.

**Discount endpoint**
- `POST /orders/{id}/discount` takes a `code` parameter and returns the updated order. It requires the `USER` role.

**Discount lookup**
- `DiscountRepository.percentFor` reads the percentage for a code from the `discount` table.

## Reviewer guide

Start with:
- `src/main/java/example/orders/DiscountService.java`: the discount calculation and the write to the order
- `src/main/java/example/orders/DiscountRepository.java`: how the code reaches the SQL
- `src/main/java/example/orders/DiscountController.java`: the endpoint and its role check

What matters:
- `percentFor` builds its SQL by concatenating the code into the query string; it needs a bound parameter.
- `applyDiscount` catches every exception and returns the order unchanged, so a failed update looks like success to the caller.
- The endpoint checks the role but not that the order belongs to the caller.

## How it was tested

- Test file `src/test/java/example/orders/DiscountServiceTest.java`: a 10% code, a 50% code capped at 15%, and an unknown code
- Commit `6f660da` Add DiscountService tests; mvn test passes: added the DiscountService tests; the subject says mvn test passes

## Risk and rollback

**Risk: high.** It changes order totals, which are money, and the query takes the code straight from the request. The error handling also hides failed updates.

**Rollback:** Revert the merge; the discount table is only read, but orders already updated keep their discounted totals.
