**Brainstorm:** Coupon codes at checkout
**Goal:** Let shoppers enter a coupon code at checkout and see the discount before paying. Marketing creates the codes.
**Decided:**
- who creates codes: Marketing, through an admin page; shoppers only redeem.
- stacking | limit: One code per order; codes do not stack.
- *where it applies: On the cart total, before tax.
**Set aside:**
- per-item discounts: Too many rules for a first version.
**Open:**
- expiry: Recommended: a date and a use count on every code.
- refunds: Recommended: a refund returns the discount to the order, not a new code.
**Risks:**
- total is rounded twice: A discount could be off by a cent.
**Next:**
1. write the redeem rules: Decide expiry and use counts first.
2. add a coupon table: One row per code.
3. change the total: Apply the discount in total.ts.
