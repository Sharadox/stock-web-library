import type { Kysely } from "kysely";
import { readQuantity } from "@sharadox/stock-web-library/quantity-check";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockLevel } from "@sharadox/stock-web-library/stock/type";

/** Adds quantities of three decimals without the floating point's leftovers. */
const add = (first: number, second: number) => Math.round((first + second) * 1000) / 1000;

/**
 * The stock of some stock items, by id: on hand everywhere (the sum of their movements), reserved (unreleased
 * reservations), free (on hand minus reserved) and where it is, by warehouse and location code. An item without
 * stock has an empty level.
 *
 * @example
 * const levels = await readStockLevels(database, [linenId]);
 * levels[linenId]; // { onHand: 12.5, reserved: 4, free: 8.5, places: [{ warehouseIdentifier: "workshop", code: "F-03", quantity: 12.5, … }] }
 */
export async function readStockLevels(
  database: Kysely<StockDatabase>,
  stockItemIds: readonly string[],
): Promise<Record<string, StockLevel>> {
  const levels: Record<string, StockLevel> = {};
  if (stockItemIds.length === 0) return levels;
  for (const id of stockItemIds) levels[id] = { onHand: 0, reserved: 0, free: 0, places: [] };
  const [places, reservations] = await Promise.all([
    database
      .selectFrom("stock_level")
      .innerJoin("storage_location", "storage_location.id", "stock_level.storage_location_id")
      .innerJoin("warehouse", "warehouse.id", "storage_location.warehouse_id")
      .select([
        "stock_level.stock_item_id",
        "stock_level.storage_location_id",
        "stock_level.quantity",
        "storage_location.warehouse_id",
        "storage_location.code",
        "warehouse.identifier",
      ])
      .where("stock_level.stock_item_id", "in", stockItemIds)
      .orderBy("warehouse.identifier")
      .orderBy("storage_location.position")
      .orderBy("storage_location.code")
      .execute(),
    database
      .selectFrom("stock_reservation")
      .select(["stock_item_id", (expression) => expression.fn.sum<string>("quantity").as("quantity")])
      .where("stock_item_id", "in", stockItemIds)
      .where((expression) =>
        expression.not(
          expression.exists(
            expression
              .selectFrom("stock_reservation_released")
              .select("stock_reservation_released.id")
              .whereRef("stock_reservation_released.stock_reservation_id", "=", "stock_reservation.id"),
          ),
        ),
      )
      .groupBy("stock_item_id")
      .execute(),
  ]);
  for (const place of places) {
    const level = levels[place.stock_item_id]!;
    const quantity = readQuantity(place.quantity);
    level.onHand = add(level.onHand, quantity);
    level.places.push({
      storageLocationId: place.storage_location_id,
      warehouseId: place.warehouse_id,
      warehouseIdentifier: place.identifier,
      code: place.code,
      quantity,
    });
  }
  for (const reservation of reservations)
    levels[reservation.stock_item_id]!.reserved = readQuantity(reservation.quantity);
  for (const level of Object.values(levels)) level.free = add(level.onHand, -level.reserved);
  return levels;
}
