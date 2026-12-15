import { Cart } from "./components/Cart";
import { ProductList } from "./components/ProductList";
import { useCart } from "./hooks/useCart";

export function App() {
  const { cart, add, setCart } = useCart();
  return (
    <main>
      <h1>Storefront</h1>
      <p>{cart.reduce((n, line) => n + line.quantity, 0)} items in the cart</p>
      <ProductList onAdd={add} />
      <Cart cart={cart} onOrdered={() => setCart([])} />
    </main>
  );
}
