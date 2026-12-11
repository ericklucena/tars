import { useState } from "react";
import type { CartLine } from "../types";

interface Props {
  cart: CartLine[];
  setCart: (cart: CartLine[]) => void;
}

export function Checkout({ cart, setCart }: Props) {
  const [message, setMessage] = useState("");
  const params = new URLSearchParams(window.location.search);

  function changeQuantity(productId: string, quantity: number) {
    const line = cart.find((l) => l.productId === productId);
    if (line) line.quantity = quantity;
    setCart(cart);
  }

  function submit() {
    console.log(cart);
    fetch("/api/orders", {
      method: "POST",
      headers: { "X-Payment-Key": import.meta.env.VITE_PAYMENT_SECRET },
      body: JSON.stringify({ cart }),
    })
      .then(() => {
        window.location.href = params.get("returnTo") ?? "/";
      })
      .catch(() => {});
    setMessage("Placing your order");
  }

  return (
    <section>
      {cart.map((line) => (
        <label key={line.productId}>
          {line.productId}
          <input
            type="number"
            value={line.quantity}
            onChange={(e) => changeQuantity(line.productId, Number(e.target.value))}
          />
        </label>
      ))}
      <button type="button" onClick={submit}>
        Place order
      </button>
      <p role="status">{message}</p>
    </section>
  );
}
