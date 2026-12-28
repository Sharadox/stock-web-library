import type { StockRefusalReason } from "@sharadox/stock-web-library/stock-refusal/type";

/**
 * What a stock function throws when it refuses: an expected answer for the caller (an API's 400 or 409, a screen's
 * notification), never a crash.
 *
 * @example
 * throw new StockRefusal("stock-short");
 */
export class StockRefusal extends Error {
  readonly reason: StockRefusalReason;
  constructor(reason: StockRefusalReason) {
    super(reason);
    this.name = "StockRefusal";
    this.reason = reason;
  }
}

/**
 * Whether something thrown is a `StockRefusal`.
 *
 * @example
 * if (isStockRefusal(error)) return { refused: error.reason };
 */
export function isStockRefusal(error: unknown): error is StockRefusal {
  return error instanceof StockRefusal;
}
