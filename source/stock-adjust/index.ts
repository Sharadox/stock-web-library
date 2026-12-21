import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { checkQuantity } from "@sharadox/stock-web-library/quantity-check";
import { REASON_MAXIMUM_LENGTH } from "@sharadox/stock-web-library/stock";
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
 * Records a count by hand: how much of a stock item is really at a location (zero included), with why. The movement
 * is the difference from what the stock said, so the history explains every change. Refusals: `quantity-invalid`,
 * `reason-invalid`, `stock-item-missing`, `storage-location-missing`, `adjustment-none` (the count is what there
 * already is). Calls `onEvent` with `stock-adjusted`.
 *
 * @example
 * await adjustStock(database, { stockItemId, storageLocationId, counted: 11, reason: "Counted on Friday." }, options);
 */
export async function adjustStock(
  database: Kysely<StockDatabase>,
  {
    stockItemId,
    storageLocationId,
    counted,
    reason,
  }: { stockItemId: string; storageLocationId: string; counted: number; reason: string },
  { onEvent }: Pick<StockOptions, "onEvent"> = {},
): Promise<StockMovement> {
  if (counted !== 0) checkQuantity(counted);
  if (reason !== reason.trim() || reason.length === 0 || reason.length > REASON_MAXIMUM_LENGTH)
    throw new StockRefusal("reason-invalid");
  return inTransaction(database, async (transaction) => {
    await lockStockItem(transaction, stockItemId);
    await checkLocations(transaction, [storageLocationId]);
    const quantity =
      Math.round((counted - (await quantityAt(transaction, stockItemId, storageLocationId))) * 1000) / 1000;
    if (quantity === 0) throw new StockRefusal("adjustment-none");
    const id = await insertMovement(transaction, {
      kind: "adjustment",
      stockItemId,
      storageLocationId,
      quantity,
      reason,
    });
    const movement = await readMovement(transaction, id);
    await onEvent?.({ name: "stock-adjusted", movement }, transaction);
    return movement;
  });
}
