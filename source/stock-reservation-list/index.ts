import type { Kysely } from "kysely";
import { readQuantity } from "@sharadox/stock-web-library/quantity-check";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockReservation } from "@sharadox/stock-web-library/stock/type";

/** The query of reservations as rows for `toReservation`, oldest first. */
function selectReservations(database: Kysely<StockDatabase>) {
  return database
    .selectFrom("stock_reservation")
    .leftJoin("stock_reservation_released", "stock_reservation_released.stock_reservation_id", "stock_reservation.id")
    .select([
      "stock_reservation.id",
      "stock_reservation.stock_item_id",
      "stock_reservation.quantity",
      "stock_reservation.created_at",
      "stock_reservation_released.id as released_id",
    ])
    .orderBy("stock_reservation.created_at")
    .orderBy("stock_reservation.id");
}

const toReservation = (row: Awaited<ReturnType<ReturnType<typeof selectReservations>["execute"]>>[number]) => ({
  id: row.id,
  stockItemId: row.stock_item_id,
  quantity: readQuantity(row.quantity),
  released: row.released_id !== null,
  createdAt: row.created_at,
});

/**
 * One reservation, or null.
 *
 * @example
 * const reservation = await readReservation(database, reservationId);
 */
export async function readReservation(
  database: Kysely<StockDatabase>,
  stockReservationId: string,
): Promise<StockReservation | null> {
  const row = await selectReservations(database)
    .where("stock_reservation.id", "=", stockReservationId)
    .executeTakeFirst();
  return row ? toReservation(row) : null;
}

/**
 * The reservations of a stock item, or those given by id, oldest first: the open ones only unless `released` is
 * asked for too.
 *
 * @example
 * const open = await listStockReservations(database, { stockItemId });
 */
export async function listStockReservations(
  database: Kysely<StockDatabase>,
  {
    stockItemId,
    stockReservationIds,
    released = false,
  }: { stockItemId?: string; stockReservationIds?: readonly string[]; released?: boolean },
): Promise<StockReservation[]> {
  let query = selectReservations(database);
  if (stockItemId) query = query.where("stock_reservation.stock_item_id", "=", stockItemId);
  if (stockReservationIds) {
    if (stockReservationIds.length === 0) return [];
    query = query.where("stock_reservation.id", "in", stockReservationIds);
  }
  if (!released) query = query.where("stock_reservation_released.id", "is", null);
  return (await query.execute()).map(toReservation);
}
