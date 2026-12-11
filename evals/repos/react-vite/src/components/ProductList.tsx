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
  return (
    <ul>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} onAdd={onAdd} />
      ))}
    </ul>
  );
}
