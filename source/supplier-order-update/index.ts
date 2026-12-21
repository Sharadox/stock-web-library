import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import { readSupplierOrders } from "@sharadox/stock-web-library/supplier-order-select";
import {
  checkLines,
  checkOrderDetails,
  lockSupplierOrder,
  writeLines,
  writeOrderDetails,
} from "@sharadox/stock-web-library/supplier-order-write";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockOptions, SupplierOrder } from "@sharadox/stock-web-library/stock/type";
import type { SupplierOrderLineInput } from "@sharadox/stock-web-library/supplier-order-write/type";

/**
 * Changes a supplier order: its lines (as a whole, only while it is a draft), the supplier's reference and the
 * expected day (`null` removes either) until it is canceled or has fully arrived. Refusals: `supplier-order-missing`,
 * `supplier-order-not-draft`, `supplier-order-closed`, and those of the values. Calls `onEvent` with
 * `supplier-order-updated`.
 *
 * @example
 * await updateSupplierOrder(database, { supplierOrderId, expectedOn: "2027-02-01" }, options);
 */
export async function updateSupplierOrder(
  database: Kysely<StockDatabase>,
  {
    supplierOrderId,
    reference,
    expectedOn,
    lines,
  }: {
    supplierOrderId: string;
    reference?: string | null;
    expectedOn?: string | null;
    lines?: readonly SupplierOrderLineInput[];
  },
  { currency, onEvent }: StockOptions,
): Promise<SupplierOrder> {
  if (lines) checkLines(lines);
  checkOrderDetails({ reference, expectedOn });
  return inTransaction(database, async (transaction) => {
    const state = await lockSupplierOrder(transaction, supplierOrderId);
    if (state === "canceled" || state === "arrived") throw new StockRefusal("supplier-order-closed");
    if (lines) {
      if (state !== "draft") throw new StockRefusal("supplier-order-not-draft");
      await writeLines(transaction, supplierOrderId, lines);
    }
    await writeOrderDetails(transaction, supplierOrderId, { reference, expectedOn });
    const [supplierOrder] = await readSupplierOrders(transaction, [supplierOrderId], { currency });
    await onEvent?.({ name: "supplier-order-updated", supplierOrder: supplierOrder! }, transaction);
    return supplierOrder!;
  });
}
