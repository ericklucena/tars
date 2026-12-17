## Summary

**Ticket:** [SHOP-77](https://jira.example.com/browse/SHOP-77)

Requests for an order that does not exist now get a 404 Not Found from the order endpoints. This maps the missing-order exception to 404 in the order controller and adds a test that placing an unknown order fails with that exception.

## Approach

Before, the order controller had no handler for the missing-order exception, so it did not turn that case into a 404.

Now the controller has a handler that answers 404 Not Found with an empty body whenever the exception is thrown from one of its endpoints. The service still throws the same exception; only the HTTP mapping is new.

## Reviewer guide

Read in this order:
1. `src/main/java/example/orders/OrderController.java`: the new handler at the end of the class: the exception maps to 404 with no body
2. `src/test/java/example/orders/OrderServiceTest.java`: the new test: placing an unknown order throws the missing-order exception

What matters:
- The handler is declared in OrderController only, so other controllers that throw the exception are not covered.
- The 404 response has no body.

Questions for the reviewer:
- Should the 404 response include the order id?

## Known issues

- No controller test checks the 404 response itself.

## How it was tested

- Test file `src/test/java/example/orders/OrderServiceTest.java`: placing an unknown order fails with the missing-order exception
- Commit `4dca62a` Cover the missing order case: Cover the missing order case

## Risk and rollback

**Risk: medium.** It changes the status returned for a missing order on this controller's endpoints, which clients may rely on.

**Rollback:** Revert the two commits; no data changes.
