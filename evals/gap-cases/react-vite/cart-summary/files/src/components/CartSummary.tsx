import type { CartLine, Product } from "../types";

interface Props {
  cart: CartLine[];
  products: Product[];
}

const DISCOUNT_THRESHOLD_CENTS = 10000;
const DISCOUNT_PERCENT = 10;

export function cartTotalCents(cart: CartLine[], products: Product[]): number {
  const subtotal = cart.reduce((sum, line) => {
    const product = products.find((p) => p.id === line.productId);
    return sum + (product ? product.priceCents * line.quantity : 0);
  }, 0);
  if (subtotal > DISCOUNT_THRESHOLD_CENTS) {
    return Math.round(subtotal - (subtotal * DISCOUNT_PERCENT) / 100);
  }
  return subtotal;
}

export function CartSummary({ cart, products }: Props) {
  const total = cartTotalCents(cart, products);
  return <p>Total: {(total / 100).toFixed(2)} EUR</p>;
}
