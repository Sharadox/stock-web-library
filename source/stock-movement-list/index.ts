import { sql, type Kysely } from "kysely";
import { readPage } from "@sharadox/interface-web-library/page";
import { selectMovements, toStockMovement } from "@sharadox/stock-web-library/stock-movement-write";
import type { Page } from "@sharadox/interface-web-library/page/type";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockMovementListInput } from "@sharadox/stock-web-library/stock-movement-list/type";
import type { StockMovement } from "@sharadox/stock-web-library/stock/type";

/**
 * A page of stock history, newest first, up to 100 at a time: every movement, or those of a stock item, at a
 * location (transfers from or to it included), or both. Throws `PageInputError` for a wrong `limit` or `cursor`.
 *
 * @example
 * const page = await listStockMovements(database, { stockItemId });
 */
export async function listStockMovements(
  database: Kysely<StockDatabase>,
  { stockItemId, storageLocationId, cursor, limit }: StockMovementListInput = {},
): Promise<Page<StockMovement>> {
  let query = selectMovements(database).clearOrderBy();
  if (stockItemId) query = query.where("stock_movement.stock_item_id", "=", stockItemId);
  if (storageLocationId)
    query = query.where((expression) =>
      expression.or([
        expression("stock_movement_location.storage_location_id", "=", storageLocationId),
        expression("stock_movement_transfer.from_location_id", "=", storageLocationId),
        expression("stock_movement_transfer.to_location_id", "=", storageLocationId),
      ]),
    );
  const page = await readPage(
    query,
    [
      { expression: sql`stock_movement.created_at`, direction: "desc", type: "timestamp" },
      { expression: sql`stock_movement.id`, direction: "desc", type: "uuid" },
    ],
    { cursor, limit },
  );
  return { items: page.items.map(toStockMovement), nextCursor: page.nextCursor };
}
