import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { checkQuantity } from "@sharadox/stock-web-library/quantity-check";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import {
  checkLocations,
  insertMovement,
  lockStockItem,
  quantityAt,
  readMovement,
} from "@sharadox/stock-web-library/stock-movement-write";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockMovement, StockOptions } from "@sharadox/stock-web-library/stock/type";

/**
 * Records stock used (by a task: the link is the application's), taken from a location. Refusals:
 * `quantity-invalid`, `stock-item-missing`, `storage-location-missing`, `stock-short` (less is there; count it again
 * with `adjustStock` first). Calls `onEvent` with `stock-used`.
 *
 * @example
 * const movement = await consumeStock(database, { stockItemId, storageLocationId, quantity: 2.5 }, options);
 */
export async function consumeStock(
  database: Kysely<StockDatabase>,
  { stockItemId, storageLocationId, quantity }: { stockItemId: string; storageLocationId: string; quantity: number },
  { onEvent }: Pick<StockOptions, "onEvent"> = {},
): Promise<StockMovement> {
  checkQuantity(quantity);
  return inTransaction(database, async (transaction) => {
    await lockStockItem(transaction, stockItemId);
    await checkLocations(transaction, [storageLocationId]);
    if ((await quantityAt(transaction, stockItemId, storageLocationId)) < quantity)
      throw new StockRefusal("stock-short");
    const id = await insertMovement(transaction, { kind: "use", stockItemId, storageLocationId, quantity: -quantity });
    const movement = await readMovement(transaction, id);
    await onEvent?.({ name: "stock-used", movement }, transaction);
    return movement;
  });
}
