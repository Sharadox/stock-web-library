import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { checkQuantity } from "@sharadox/stock-web-library/quantity-check";
import { lockStockItem } from "@sharadox/stock-web-library/stock-movement-write";
import { readReservation } from "@sharadox/stock-web-library/stock-reservation-list";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockOptions, StockReservation } from "@sharadox/stock-web-library/stock/type";

/**
 * Sets stock aside (for an item of a job: the link is the application's) until it is used or freed
 * (`releaseStockReservation`). It may set aside more than is free: the free stock goes below zero and shows what is
 * missing. Refusals: `quantity-invalid`, `stock-item-missing`. Calls `onEvent` with `stock-reserved`.
 *
 * @example
 * const reservation = await createStockReservation(database, { stockItemId, quantity: 6 }, options);
 */
export async function createStockReservation(
  database: Kysely<StockDatabase>,
  { stockItemId, quantity }: { stockItemId: string; quantity: number },
  { onEvent }: Pick<StockOptions, "onEvent"> = {},
): Promise<StockReservation> {
  checkQuantity(quantity);
  return inTransaction(database, async (transaction) => {
    await lockStockItem(transaction, stockItemId);
    const { id } = await transaction
      .insertInto("stock_reservation")
      .values({ stock_item_id: stockItemId, quantity })
      .returning("id")
      .executeTakeFirstOrThrow();
    const reservation = (await readReservation(transaction, id))!;
    await onEvent?.({ name: "stock-reserved", reservation }, transaction);
    return reservation;
  });
}
