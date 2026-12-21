import { expect, test } from "vitest";
import { isStockRefusal, StockRefusal } from "@sharadox/stock-web-library/stock-refusal";

test("carries its reason and is told apart from other errors", () => {
  const refusal = new StockRefusal("stock-short");
  expect(refusal.reason).toBe("stock-short");
  expect(refusal.message).toBe("stock-short");
  expect(refusal.name).toBe("StockRefusal");
  expect(isStockRefusal(refusal)).toBe(true);
  expect(isStockRefusal(new Error("stock-short"))).toBe(false);
});
