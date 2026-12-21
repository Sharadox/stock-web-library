import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import { readSupplierOrders } from "@sharadox/stock-web-library/supplier-order-select";
import { lockSupplierOrder } from "@sharadox/stock-web-library/supplier-order-write";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockOptions, SupplierOrder } from "@sharadox/stock-web-library/stock/type";

/**
 * Cancels a supplier order, a draft or a placed one, while nothing of it has arrived. Refusals:
 * `supplier-order-missing`, `supplier-order-closed` (already canceled), `supplier-order-arrived`. Calls `onEvent`
 * with `supplier-order-canceled`.
 *
 * @example
 * await cancelSupplierOrder(database, supplierOrderId, options);
 */
export async function cancelSupplierOrder(
  database: Kysely<StockDatabase>,
  supplierOrderId: string,
  { currency, onEvent }: StockOptions,
): Promise<SupplierOrder> {
  return inTransaction(database, async (transaction) => {
    const state = await lockSupplierOrder(transaction, supplierOrderId);
    if (state === "canceled") throw new StockRefusal("supplier-order-closed");
    if (state === "partly-arrived" || state === "arrived") throw new StockRefusal("supplier-order-arrived");
    await transaction.insertInto("supplier_order_canceled").values({ supplier_order_id: supplierOrderId }).execute();
    const [supplierOrder] = await readSupplierOrders(transaction, [supplierOrderId], { currency });
    await onEvent?.({ name: "supplier-order-canceled", supplierOrder: supplierOrder! }, transaction);
    return supplierOrder!;
  });
}
