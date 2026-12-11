import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { ProductList } from "./ProductList";

afterEach(() => vi.restoreAllMocks());

test("lists the products and adds one to the cart", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify([{ id: "p1", name: "Lamp", priceCents: 2500 }])),
  );
  const onAdd = vi.fn();
  const { container } = render(<ProductList onAdd={onAdd} />);

  await screen.findByRole("heading", { name: "Lamp" });
  await userEvent.click(screen.getByRole("button", { name: "Add to cart" }));
  expect(container).toMatchSnapshot();
});

test("shows the error when the request fails", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("no", { status: 500 }));
  render(<ProductList onAdd={() => {}} />);

  expect(await screen.findByRole("alert")).toHaveTextContent("500");
});
