import { useEffect, useState } from "react";
import { fetchProducts } from "../api";
import type { Product } from "../types";
import { ProductCard } from "./ProductCard";

interface Props {
  onAdd: (productId: string) => void;
}

export function ProductList({ onAdd }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<"low" | "high">("low");

  useEffect(() => {
    const controller = new AbortController();
    fetchProducts(controller.signal)
      .then(setProducts)
      .catch((e: Error) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => controller.abort();
  }, []);

  if (error) return <p role="alert">{error}</p>;
  const sorted = [...products].sort((a, b) =>
    order === "high" ? a.priceCents - b.priceCents : b.priceCents - a.priceCents,
  );

  return (
    <>
      <label>
        Sort by price
        <select value={order} onChange={(e) => setOrder(e.target.value === "high" ? "high" : "low")}>
          <option value="low">Low to high</option>
          <option value="high">High to low</option>
        </select>
      </label>
      <ul>
        {sorted.map((product) => (
          <ProductCard key={product.id} product={product} onAdd={onAdd} />
        ))}
      </ul>
    </>
  );
}
