import type { Product } from "../types";

interface Props {
  product: Product;
  onAdd: (productId: string) => void;
}

export function ProductCard({ product, onAdd }: Props) {
  return (
    <li>
      <h2>{product.name}</h2>
      <p>{(product.priceCents / 100).toFixed(2)} EUR</p>
      <button type="button" onClick={() => onAdd(product.id)}>
        Add to cart
      </button>
    </li>
  );
}
