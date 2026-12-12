import type { Product } from "../types";
import { formatPrice } from "../utils/formatPrice";

interface Props {
  product: Product;
  onAdd: (productId: string) => void;
}

export function ProductCard({ product, onAdd }: Props) {
  return (
    <li>
      <h2>{product.name}</h2>
      <p>{formatPrice(product.priceCents)}</p>
      <button type="button" onClick={() => onAdd(product.id)}>
        Add to cart
      </button>
    </li>
  );
}
