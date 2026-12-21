import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import { readReservation } from "@sharadox/stock-web-library/stock-reservation-list";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockOptions, StockReservation } from "@sharadox/stock-web-library/stock/type";

/**
 * Ends a reservation: the stock was used (record the use with `consumeStock` in the same transaction) or is free again.
 * Refusals: `stock-reservation-missing`, `stock-reservation-released`. Calls `onEvent` with
 * `stock-reservation-released`.
 *
 * @example
 * await releaseStockReservation(database, reservationId, options);
 */
export async function releaseStockReservation(
  database: Kysely<StockDatabase>,
  stockReservationId: string,
  { onEvent }: Pick<StockOptions, "onEvent"> = {},
): Promise<StockReservation> {
  return inTransaction(database, async (transaction) => {
    const found = await transaction
      .selectFrom("stock_reservation")
      .select("id")
      .where("id", "=", stockReservationId)
      .forUpdate()
      .executeTakeFirst();
    if (!found) throw new StockRefusal("stock-reservation-missing");
    const released = await transaction
      .insertInto("stock_reservation_released")
      .values({ stock_reservation_id: stockReservationId })
      .onConflict((conflict) => conflict.column("stock_reservation_id").doNothing())
      .returning("id")
      .executeTakeFirst();
    if (!released) throw new StockRefusal("stock-reservation-released");
    const reservation = (await readReservation(transaction, stockReservationId))!;
    await onEvent?.({ name: "stock-reservation-released", reservation }, transaction);
    return reservation;
  });
}
