export interface Product {
  id: string;
  name: string;
  priceCents: number;
}

export interface CartLine {
  productId: string;
  quantity: number;
}
