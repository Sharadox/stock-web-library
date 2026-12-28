import { sql, type Kysely } from "kysely";
import { createMoney } from "@sharadox/money-web-library/money";
import { multiplyMoney } from "@sharadox/money-web-library/money-multiply";
import { sumMoney } from "@sharadox/money-web-library/money-sum";
import { readQuantity } from "@sharadox/stock-web-library/quantity-check";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type {
  SupplierOrder,
  SupplierOrderLine,
  SupplierOrderLineState,
  SupplierOrderState,
} from "@sharadox/stock-web-library/stock/type";

/**
 * Some supplier orders' lines, with what of each arrived and its state, in each order's line order (by creation).
 *
 * @example
 * const lines = await readLines(database, { supplierOrderIds: [orderId] }, { currency: "EUR" });
 */
export async function readLines(
  database: Kysely<StockDatabase>,
  where: { supplierOrderIds: readonly string[] } | { lineIds: readonly string[] },
  { currency }: { currency: string },
): Promise<SupplierOrderLine[]> {
  const ids = "lineIds" in where ? where.lineIds : where.supplierOrderIds;
  if (ids.length === 0) return [];
  const [lines, arrivals] = await Promise.all([
    database
      .selectFrom("supplier_order_line")
      .select(["id", "supplier_order_id", "stock_item_id", "quantity", "unit_cost_amount"])
      .where("lineIds" in where ? "id" : "supplier_order_id", "in", ids)
      .orderBy("created_at")
      .orderBy("id")
      .execute(),
    database
      .selectFrom("supplier_order_line_arrived")
      .innerJoin("supplier_order_line", "supplier_order_line.id", "supplier_order_line_arrived.supplier_order_line_id")
      .select([
        "supplier_order_line_arrived.id",
        "supplier_order_line_arrived.supplier_order_line_id",
        "supplier_order_line_arrived.quantity",
        "supplier_order_line_arrived.storage_location_id",
        "supplier_order_line_arrived.created_at",
      ])
      .where("lineIds" in where ? "supplier_order_line.id" : "supplier_order_line.supplier_order_id", "in", ids)
      .orderBy("supplier_order_line_arrived.created_at")
      .orderBy("supplier_order_line_arrived.id")
      .execute(),
  ]);
  return lines.map((line) => {
    const arrived = arrivals
      .filter((arrival) => arrival.supplier_order_line_id === line.id)
      .map((arrival) => ({
        id: arrival.id,
        quantity: readQuantity(arrival.quantity),
        storageLocationId: arrival.storage_location_id,
        arrivedAt: arrival.created_at,
      }));
    const quantity = readQuantity(line.quantity);
    const arrivedQuantity = Math.round(arrived.reduce((sum, arrival) => sum + arrival.quantity, 0) * 1000) / 1000;
    const state: SupplierOrderLineState =
      arrivedQuantity === 0 ? "pending" : arrivedQuantity < quantity ? "partly-arrived" : "arrived";
    return {
      id: line.id,
      supplierOrderId: line.supplier_order_id,
      stockItemId: line.stock_item_id,
      quantity,
      unitCost: createMoney(Number(line.unit_cost_amount), currency),
      arrivedQuantity,
      state,
      arrivals: arrived,
    };
  });
}

/**
 * The query of supplier orders as rows for `readSupplierOrders`, with their state and facts, newest first.
 *
 * @example
 * const rows = await selectSupplierOrders(database).where("supplier_order.supplier_party_id", "=", supplierId).execute();
 */
export function selectSupplierOrders(database: Kysely<StockDatabase>) {
  return database
    .selectFrom("supplier_order")
    .leftJoin("supplier_order_reference", "supplier_order_reference.supplier_order_id", "supplier_order.id")
    .leftJoin("supplier_order_expected", "supplier_order_expected.supplier_order_id", "supplier_order.id")
    .leftJoin("supplier_order_placed", "supplier_order_placed.supplier_order_id", "supplier_order.id")
    .leftJoin("supplier_order_canceled", "supplier_order_canceled.supplier_order_id", "supplier_order.id")
    .select([
      "supplier_order.id",
      "supplier_order.number",
      "supplier_order.supplier_party_id",
      "supplier_order.created_at",
      "supplier_order_reference.value as reference",
      sql<string | null>`to_char(supplier_order_expected.date, 'YYYY-MM-DD')`.as("expected_on"),
      "supplier_order_placed.created_at as placed_at",
      "supplier_order_canceled.created_at as canceled_at",
      sql<SupplierOrderState>`supplier_order_state(supplier_order.id)`.as("state"),
    ])
    .orderBy("supplier_order.created_at", "desc")
    .orderBy("supplier_order.id", "desc");
}

/**
 * Supplier orders as `SupplierOrder`s, in the order of `supplierOrderIds` (ids without an order left out), with
 * their lines, arrivals and total (in `currency`).
 *
 * @example
 * const [order] = await readSupplierOrders(database, [orderId], { currency: "EUR" });
 */
export async function readSupplierOrders(
  database: Kysely<StockDatabase>,
  supplierOrderIds: readonly string[],
  { currency }: { currency: string },
): Promise<SupplierOrder[]> {
  if (supplierOrderIds.length === 0) return [];
  const [rows, lines] = await Promise.all([
    selectSupplierOrders(database).where("supplier_order.id", "in", supplierOrderIds).execute(),
    readLines(database, { supplierOrderIds }, { currency }),
  ]);
  const byId = new Map(rows.map((row) => [row.id, row]));
  return supplierOrderIds.flatMap((id) => {
    const row = byId.get(id);
    if (!row) return [];
    const own = lines.filter((line) => line.supplierOrderId === id);
    return [
      {
        id,
        number: row.number,
        supplierPartyId: row.supplier_party_id,
        state: row.state,
        reference: row.reference,
        expectedOn: row.expected_on,
        createdAt: row.created_at,
        placedAt: row.placed_at,
        canceledAt: row.canceled_at,
        lines: own,
        total: sumMoney(
          own.map((line) => multiplyMoney(line.unitCost, line.quantity)),
          currency,
        ),
      },
    ];
  });
}
