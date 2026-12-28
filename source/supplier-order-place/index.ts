import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import { readSupplierOrders } from "@sharadox/stock-web-library/supplier-order-select";
import { lockSupplierOrder } from "@sharadox/stock-web-library/supplier-order-write";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockOptions, SupplierOrder } from "@sharadox/stock-web-library/stock/type";

/**
 * Places a draft supplier order (sent to the supplier): its lines are fixed from then on, and arrivals can be
 * recorded. Refusals: `supplier-order-missing`, `supplier-order-closed` (canceled), `supplier-order-not-draft`
 * (already placed). Calls `onEvent` with `supplier-order-placed`.
 *
 * @example
 * await placeSupplierOrder(database, supplierOrderId, options);
 */
export async function placeSupplierOrder(
  database: Kysely<StockDatabase>,
  supplierOrderId: string,
  { currency, onEvent }: StockOptions,
): Promise<SupplierOrder> {
  return inTransaction(database, async (transaction) => {
    const state = await lockSupplierOrder(transaction, supplierOrderId);
    if (state === "canceled") throw new StockRefusal("supplier-order-closed");
    if (state !== "draft") throw new StockRefusal("supplier-order-not-draft");
    await transaction.insertInto("supplier_order_placed").values({ supplier_order_id: supplierOrderId }).execute();
    const [supplierOrder] = await readSupplierOrders(transaction, [supplierOrderId], { currency });
    await onEvent?.({ name: "supplier-order-placed", supplierOrder: supplierOrder! }, transaction);
    return supplierOrder!;
  });
}
