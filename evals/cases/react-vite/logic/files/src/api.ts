import type { CartLine, Product } from "./types";

function isProduct(value: unknown): value is Product {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === "string" && typeof v.name === "string" && typeof v.priceCents === "number";
}

export async function fetchProducts(signal?: AbortSignal): Promise<Product[]> {
  const response = await fetch("/api/products", { signal });
  if (!response.ok) {
    throw new Error(`Products request failed: ${response.status}`);
  }
  const body: unknown = await response.json();
  if (!Array.isArray(body) || !body.every(isProduct)) {
    throw new Error("Products response has an unexpected shape");
  }
  return body;
}

export async function placeOrder(lines: CartLine[], email: string, name: string): Promise<void> {
  const response = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lines, email, name }),
  });
  if (!response.ok) {
    throw new Error(`Order request failed: ${response.status}`);
  }
}
