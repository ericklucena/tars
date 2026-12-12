import { ProductList } from "./components/ProductList";
import { ProductReviews } from "./components/ProductReviews";
import { useCart } from "./hooks/useCart";

export function App() {
  const { cart, add } = useCart();
  return (
    <main>
      <h1>Storefront</h1>
      <p>{cart.reduce((n, line) => n + line.quantity, 0)} items in the cart</p>
      <ProductList onAdd={add} />
      <ProductReviews productId="p1" />
    </main>
  );
}
