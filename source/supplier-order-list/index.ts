import { sql, type Kysely } from "kysely";
import { readPage } from "@sharadox/interface-web-library/page";
import { readSupplierOrders, selectSupplierOrders } from "@sharadox/stock-web-library/supplier-order-select";
import type { Page } from "@sharadox/interface-web-library/page/type";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { SupplierOrderListInput } from "@sharadox/stock-web-library/supplier-order-list/type";
import type { SupplierOrder } from "@sharadox/stock-web-library/stock/type";

/**
 * A page of supplier orders, newest first, up to 100 at a time: all of them, or those in some states (placed and
 * partly arrived: what is on its way), of one supplier, or with a line of one stock item. Throws `PageInputError`
 * for a wrong `limit` or `cursor`.
 *
 * @example
 * const arriving = await listSupplierOrders(database, { states: ["placed", "partly-arrived"] }, { currency: "EUR" });
 */
export async function listSupplierOrders(
  database: Kysely<StockDatabase>,
  { states, supplierPartyId, stockItemId, cursor, limit }: SupplierOrderListInput,
  options: { currency: string },
): Promise<Page<SupplierOrder>> {
  let query = selectSupplierOrders(database).clearOrderBy();
  if (states) {
    if (states.length === 0) return { items: [], nextCursor: null };
    query = query.where(sql<string>`supplier_order_state(supplier_order.id)`, "in", states);
  }
  if (supplierPartyId) query = query.where("supplier_order.supplier_party_id", "=", supplierPartyId);
  if (stockItemId)
    query = query.where((expression) =>
      expression.exists(
        expression
          .selectFrom("supplier_order_line")
          .select("supplier_order_line.id")
          .whereRef("supplier_order_line.supplier_order_id", "=", "supplier_order.id")
          .where("supplier_order_line.stock_item_id", "=", stockItemId),
      ),
    );
  const page = await readPage(
    query,
    [
      { expression: sql`supplier_order.created_at`, direction: "desc", type: "timestamp" },
      { expression: sql`supplier_order.id`, direction: "desc", type: "uuid" },
    ],
    { cursor, limit },
  );
  return {
    items: await readSupplierOrders(
      database,
      page.items.map(({ id }) => id),
      options,
    ),
    nextCursor: page.nextCursor,
  };
}
