# Shop web

| | |
|---|---|
| Project | shop-web |
| Created | 2026-12-12T10:00:00+00:00 · TARS 0.3.0 · schema 1.1 |

## What it does

A storefront for browsing products and paying for a cart. Shoppers use it in the browser.

Staff use the admin pages to edit prices.

## How to run

Copy `.env.example` to `.env` before the first start.

Requirements:

- **Node 24** · `package.json:5-7`: The version `engines` asks for.
- **stripe\_\*** · `README.md:12-14`: Test keys are needed for payments.

Commands:

- `npm install` · `package.json:8`: Installs the packages.
- `` npm run dev -- --port=`$PORT` `` · `package.json:9`: Starts the dev server.

## How to test

The tests need no network.

- `npm test` · `package.json:10`: Runs the unit tests once.

## Architecture

The pages call the cart service; the service stores carts and asks the payment gateway to charge.

```mermaid
flowchart LR
  subgraph g1 ["Cart"]
    n1["CartPage"]
    n2["CartService"]
  end
  n3[("carts table")]
  n4(["Payment gateway"])
  n1 -->|"add(item)"| n2
  n2 --> n3
  n2 -.->|"charge"| n4
```

Where the parts are:

- **CartPage** · `src/cart/page.ts`
- **CartService** · `src/cart/service.ts:10-40`

## Conventions

- **qty \| max** · `src/cart/service.ts:22-24`: Quantities are capped in the service, not the page.
- **named exports** · `src/cart/page.ts:1-3`: Modules export by name; there are no default exports.

## Where to start

1. **src/cart/service.ts** · `src/cart/service.ts:10-40`: The core rules of the cart.
2. **src/cart/page.ts** · `src/cart/page.ts`: How the page calls the service.
