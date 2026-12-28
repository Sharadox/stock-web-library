import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { checkQuantity, readQuantity } from "@sharadox/stock-web-library/quantity-check";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import {
  checkLocations,
  insertMovement,
  lockStockItem,
  readMovement,
} from "@sharadox/stock-web-library/stock-movement-write";
import { readSupplierOrders } from "@sharadox/stock-web-library/supplier-order-select";
import { lockSupplierOrder } from "@sharadox/stock-web-library/supplier-order-write";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockMovement, StockOptions, SupplierOrder } from "@sharadox/stock-web-library/stock/type";

/**
 * Records what of a placed order's line arrived and where it was put (a scanned location): the arrival, and the
 * stock movement adding it there. Partial arrivals add up; the line is arrived when they reach its quantity, the
 * order when every line is. Refusals: `quantity-invalid`, `supplier-order-line-missing`,
 * `storage-location-missing`, `supplier-order-not-placed`, `supplier-order-closed` (canceled, or all arrived),
 * `arrival-too-much` (more than the line still waits for). Calls `onEvent` with `arrival-recorded`.
 *
 * @example
 * const { supplierOrder } = await recordArrival(database, { supplierOrderLineId, quantity: 12, storageLocationId }, options);
 */
export async function recordArrival(
  database: Kysely<StockDatabase>,
  {
    supplierOrderLineId,
    quantity,
    storageLocationId,
  }: { supplierOrderLineId: string; quantity: number; storageLocationId: string },
  { currency, onEvent }: StockOptions,
): Promise<{ supplierOrder: SupplierOrder; movement: StockMovement }> {
  checkQuantity(quantity);
  return inTransaction(database, async (transaction) => {
    const line = await transaction
      .selectFrom("supplier_order_line")
      .select(["supplier_order_id", "stock_item_id", "quantity"])
      .where("id", "=", supplierOrderLineId)
      .executeTakeFirst();
    if (!line) throw new StockRefusal("supplier-order-line-missing");
    const state = await lockSupplierOrder(transaction, line.supplier_order_id);
    if (state === "draft") throw new StockRefusal("supplier-order-not-placed");
    if (state === "canceled" || state === "arrived") throw new StockRefusal("supplier-order-closed");
    await lockStockItem(transaction, line.stock_item_id);
    await checkLocations(transaction, [storageLocationId]);
    const arrived = await transaction
      .selectFrom("supplier_order_line_arrived")
      .select((expression) => expression.fn.sum<string>("quantity").as("quantity"))
      .where("supplier_order_line_id", "=", supplierOrderLineId)
      .executeTakeFirstOrThrow();
    if (readQuantity(arrived.quantity) + quantity > readQuantity(line.quantity) + 1e-9)
      throw new StockRefusal("arrival-too-much");
    const { id: arrivedId } = await transaction
      .insertInto("supplier_order_line_arrived")
      .values({ supplier_order_line_id: supplierOrderLineId, quantity, storage_location_id: storageLocationId })
      .returning("id")
      .executeTakeFirstOrThrow();
    const movementId = await insertMovement(transaction, {
      kind: "arrival",
      stockItemId: line.stock_item_id,
      quantity,
      storageLocationId,
      arrivedId,
    });
    const movement = await readMovement(transaction, movementId);
    const [supplierOrder] = await readSupplierOrders(transaction, [line.supplier_order_id], { currency });
    await onEvent?.({ name: "arrival-recorded", supplierOrder: supplierOrder! }, transaction);
    return { supplierOrder: supplierOrder!, movement };
  });
}
