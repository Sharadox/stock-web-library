import { expect, test } from "vitest";
import { checkAmount, checkQuantity, readQuantity } from "@sharadox/stock-web-library/quantity-check";

test("accepts quantities above zero with up to three decimals, and refuses the rest", () => {
  expect(checkQuantity(2.5)).toBe(2.5);
  expect(checkQuantity(0.001)).toBe(0.001);
  expect(checkQuantity(999_999_999.999)).toBe(999_999_999.999);
  for (const wrong of [0, -1, 0.0001, Number.NaN, Infinity, 1_000_000_000])
    expect(() => checkQuantity(wrong)).toThrow("quantity-invalid");
  expect(checkQuantity(-2, { signed: true })).toBe(-2);
  expect(() => checkQuantity(0, { signed: true })).toThrow("quantity-invalid");
});

test("accepts amounts as whole minor units from zero, and reads quantities back from text", () => {
  expect(checkAmount(0)).toBe(0);
  expect(checkAmount(1250)).toBe(1250);
  for (const wrong of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1])
    expect(() => checkAmount(wrong)).toThrow("amount-invalid");
  expect(readQuantity("12.500")).toBe(12.5);
  expect(readQuantity(null)).toBe(0);
});
