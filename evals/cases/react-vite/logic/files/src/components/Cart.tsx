import { type FormEvent, useEffect, useState } from "react";
import { fetchProducts, placeOrder } from "../api";
import type { CartLine, Product } from "../types";

interface Props {
  cart: CartLine[];
  onOrdered: () => void;
}

export function Cart({ cart, onOrdered }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchProducts(controller.signal)
      .then(setProducts)
      .catch((e: Error) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => controller.abort();
  }, []);

  const totalCents = cart.reduce((sum, line) => {
    const product = products.find((p) => p.id === line.productId);
    return sum + (product?.priceCents ?? 0);
  }, 0);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      await placeOrder(cart, name, email);
      onOrdered();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The order failed");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <h2>Your cart</h2>
      <p>Total: {(totalCents / 100).toFixed(2)} EUR</p>
      <label>
        Name
        <input required value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Email
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={sending || cart.length > 0}>
        Place order
      </button>
    </form>
  );
}
