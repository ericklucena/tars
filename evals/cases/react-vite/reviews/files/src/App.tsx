import { ProductList } from "./components/ProductList";
import { ReviewList } from "./components/ReviewList";
import { useCart } from "./hooks/useCart";

export function App() {
  const { cart, add } = useCart();
  return (
    <main>
      <h1>Storefront</h1>
      <p>{cart.reduce((n, line) => n + line.quantity, 0)} items in the cart</p>
      <ProductList onAdd={add} />
      <ReviewList productId="p1" />
    </main>
  );
}
