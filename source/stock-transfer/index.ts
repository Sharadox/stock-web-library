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
 * Moves stock from one location to another (Move Here), in any warehouses. Refusals: `quantity-invalid`,
 * `transfer-same-location`, `stock-item-missing`, `storage-location-missing`, `stock-short`. Calls `onEvent` with
 * `stock-transferred`.
 *
 * @example
 * await transferStock(database, { stockItemId, fromLocationId, toLocationId, quantity: 4 }, options);
 */
export async function transferStock(
  database: Kysely<StockDatabase>,
  {
    stockItemId,
    fromLocationId,
    toLocationId,
    quantity,
  }: { stockItemId: string; fromLocationId: string; toLocationId: string; quantity: number },
  { onEvent }: Pick<StockOptions, "onEvent"> = {},
): Promise<StockMovement> {
  checkQuantity(quantity);
  if (fromLocationId === toLocationId) throw new StockRefusal("transfer-same-location");
  return inTransaction(database, async (transaction) => {
    await lockStockItem(transaction, stockItemId);
    await checkLocations(transaction, [fromLocationId, toLocationId]);
    if ((await quantityAt(transaction, stockItemId, fromLocationId)) < quantity) throw new StockRefusal("stock-short");
    const id = await insertMovement(transaction, {
      kind: "transfer",
      stockItemId,
      fromLocationId,
      toLocationId,
      quantity,
    });
    const movement = await readMovement(transaction, id);
    await onEvent?.({ name: "stock-transferred", movement }, transaction);
    return movement;
  });
}
