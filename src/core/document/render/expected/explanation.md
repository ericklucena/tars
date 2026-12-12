# Adding an item to the cart

| | |
|---|---|
| Subject | how adding an item to the cart works |
| Created | 2026-12-12T10:00:00+00:00 · TARS 0.3.0 · schema 1.0 |

## Purpose

The cart service keeps what a shopper wants to buy.

It is used by the cart page and by the checkout.

## Entry points

- **CartService.add** · `src/cart/service.ts:10-40`: Adds one item and returns the cart.
- **POST /cart/items** · `src/cart/routes.ts:8`: The route the page calls.

## Flow

The page calls `add`. The service checks the cart, then writes through the repository.

The cart comes back to the page.

```mermaid
sequenceDiagram
  participant p1 as Cart page
  participant p2 as CartService
  participant p3 as CartRepository
  p1->>p2: add(item)
  alt item already in cart
    p2->>p3: increment(item)
  else new item
    p2->>p3: insert(item)
    Note over p3: unique per cart
  end
  p2-->>p1: updated cart
```

## Dependencies

- **CartRepository** · `src/cart/repository.ts`: Stores the cart rows.
- **stripe\_\***: Prices come from the payment API; no code of ours.

## Gotchas

- **qty \| max** · `src/cart/service.ts:22-24`: The quantity is capped at 99 without an error.
- **\_retry** · `src/cart/service.ts:31-35`: A timeout retries once, so add can run twice.
- **Cart.total** · `src/cart/cart.ts:12-18`: Rounds per line, not per cart.
