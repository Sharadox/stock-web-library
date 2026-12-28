import { QUANTITY_MAXIMUM } from "@sharadox/stock-web-library/stock";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";

/**
 * Checks a quantity: a finite number with up to three decimals, at most `QUANTITY_MAXIMUM`, above zero (or, when
 * `signed`, anything but zero). Refuses `quantity-invalid`.
 *
 * @example
 * checkQuantity(2.5); // 2.5
 */
export function checkQuantity(quantity: number, { signed = false }: { signed?: boolean } = {}): number {
  const size = Math.abs(quantity);
  const decimals = Math.abs(Math.round(size * 1000) - size * 1000) < 1e-6;
  if (!Number.isFinite(quantity) || !decimals || size > QUANTITY_MAXIMUM || size < 0.001 || (!signed && quantity < 0))
    throw new StockRefusal("quantity-invalid");
  return quantity;
}

/**
 * Checks an amount: whole minor units (cents), from zero, safe for JavaScript. Refuses `amount-invalid`.
 *
 * @example
 * checkAmount(1250); // 1250
 */
export function checkAmount(amount: number): number {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new StockRefusal("amount-invalid");
  return amount;
}

/**
 * A quantity as the database gives it (`numeric` text, or nothing for none) as a number.
 *
 * @example
 * readQuantity("12.500"); // 12.5
 */
export function readQuantity(value: string | number | null): number {
  return value === null ? 0 : Number(value);
}
