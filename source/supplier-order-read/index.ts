import type { Kysely } from "kysely";
import { readSupplierOrders } from "@sharadox/stock-web-library/supplier-order-select";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { SupplierOrder } from "@sharadox/stock-web-library/stock/type";

/**
 * One supplier order with its state, lines, arrivals and total, or null.
 *
 * @example
 * const order = await readSupplierOrder(database, orderId, { currency: "EUR" }); // { state: "partly-arrived", … }
 */
export async function readSupplierOrder(
  database: Kysely<StockDatabase>,
  supplierOrderId: string,
  options: { currency: string },
): Promise<SupplierOrder | null> {
  const [order] = await readSupplierOrders(database, [supplierOrderId], options);
  return order ?? null;
}
