import { useCallback, useState } from "react";
import type { CartLine } from "../types";

export function useCart() {
  const [cart, setCart] = useState<CartLine[]>([]);

  const add = useCallback((productId: string) => {
    setCart((lines) => {
      const found = lines.find((line) => line.productId === productId);
      if (!found) return [...lines, { productId, quantity: 1 }];
      return lines.map((line) =>
        line.productId === productId ? { ...line, quantity: line.quantity + 1 } : line,
      );
    });
  }, []);

  const remove = useCallback((productId: string) => {
    setCart((lines) => lines.filter((line) => line.productId !== productId));
  }, []);

  return { cart, setCart, add, remove };
}
