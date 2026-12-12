import { render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ProductReviews } from "./ProductReviews";

afterEach(() => vi.restoreAllMocks());

test("lists the reviews of a product", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify([{ id: "r1", author: "Ada", rating: 5, body: "Bright" }])),
  );
  render(<ProductReviews productId="p1" />);

  expect(await screen.findByText("Ada")).toBeVisible();
});
