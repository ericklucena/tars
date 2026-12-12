import { expect, test } from "vitest";
import { formatPrice } from "./formatPrice";

test("formats cents as euros with two decimals", () => {
  expect(formatPrice(2500)).toBe("25.00 EUR");
  expect(formatPrice(5)).toBe("0.05 EUR");
});
