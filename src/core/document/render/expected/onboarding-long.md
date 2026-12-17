# Shop web, long

| | |
|---|---|
| Project | shop-web |
| Created | 2026-12-12T10:00:00+00:00 · TARS 0.3.0 · schema 1.1 |

## What it does

word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word ends here.

Second paragraph that the chat leaves out.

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

1. **src/part1.ts** · `src/part1.ts`: Part 1 of the reading order.
2. **src/part2.ts** · `src/part2.ts`: Part 2 of the reading order.
3. **src/part3.ts** · `src/part3.ts`: Part 3 of the reading order.
4. **src/part4.ts** · `src/part4.ts`: Part 4 of the reading order.
5. **src/part5.ts** · `src/part5.ts`: Part 5 of the reading order.
6. **src/part6.ts** · `src/part6.ts`: Part 6 of the reading order.
7. **src/part7.ts** · `src/part7.ts`: Part 7 of the reading order.
8. **src/part8.ts** · `src/part8.ts`: Part 8 of the reading order.

## Warnings

- warning 1
- warning 2
- warning 3
- warning 4
- warning 5
