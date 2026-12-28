import type { Kysely } from "kysely";
import { readLines, selectSupplierOrders } from "@sharadox/stock-web-library/supplier-order-select";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { SupplierOrderLineSummary } from "@sharadox/stock-web-library/stock/type";

/**
 * Some supplier order lines by id, each with its order's number, supplier, state and expected day, and what of it
 * arrived and where: what a task's material bought for it shows ("Arrived · Workshop · F-03", "Expected on 1
 * February"), and whether it still blocks the task (the line isn't `arrived`). Ids without a line are left out.
 *
 * @example
 * const [line] = await readSupplierOrderLines(database, [lineId], { currency: "EUR" }); // { state: "arrived", arrivals: [...] }
 */
export async function readSupplierOrderLines(
  database: Kysely<StockDatabase>,
  lineIds: readonly string[],
  options: { currency: string },
): Promise<SupplierOrderLineSummary[]> {
  const lines = await readLines(database, { lineIds }, options);
  if (lines.length === 0) return [];
  const orders = await selectSupplierOrders(database)
    .where("supplier_order.id", "in", [...new Set(lines.map((line) => line.supplierOrderId))])
    .execute();
  const byId = new Map(orders.map((order) => [order.id, order]));
  const byLine = new Map(lines.map((line) => [line.id, line]));
  return lineIds.flatMap((id) => {
    const line = byLine.get(id);
    if (!line) return [];
    const order = byId.get(line.supplierOrderId)!;
    return [
      {
        ...line,
        number: order.number,
        supplierPartyId: order.supplier_party_id,
        orderState: order.state,
        expectedOn: order.expected_on,
      },
    ];
  });
}
