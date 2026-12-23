import { sql, type Kysely } from "kysely";
import { readStockLevels } from "@sharadox/stock-web-library/stock-level-read";
import { readQuantity } from "@sharadox/stock-web-library/quantity-check";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockItem, StockUnit } from "@sharadox/stock-web-library/stock/type";

/** Each unit's table. */
export const UNIT_TABLES = {
  meter: "stock_item_unit_meter",
  "square-meter": "stock_item_unit_square_meter",
  piece: "stock_item_unit_piece",
  kilogram: "stock_item_unit_kilogram",
} as const satisfies Record<StockUnit, string>;

/**
 * The selection of a stock item's unit, from its unit tables (`stock_item.id` in scope), as `unit`.
 *
 * @example
 * database.selectFrom("stock_item").select(["stock_item.id", selectStockUnit()]);
 */
export function selectStockUnit() {
  return sql<StockUnit>`case
    when exists (select 1 from stock_item_unit_meter unit where unit.stock_item_id = stock_item.id) then 'meter'
    when exists (select 1 from stock_item_unit_square_meter unit where unit.stock_item_id = stock_item.id) then 'square-meter'
    when exists (select 1 from stock_item_unit_kilogram unit where unit.stock_item_id = stock_item.id) then 'kilogram'
    else 'piece' end`.as("unit");
}

/**
 * Some stock items as `StockItem`s, in the order of `stockItemIds` (ids without an item left out): name, SKU, unit,
 * minimum, suppliers' prices (in `currency`) and stock.
 *
 * @example
 * const [linen] = await readStockItems(database, [linenId], { currency: "EUR" });
 */
export async function readStockItems(
  database: Kysely<StockDatabase>,
  stockItemIds: readonly string[],
  { currency }: { currency: string },
): Promise<StockItem[]> {
  if (stockItemIds.length === 0) return [];
  const [rows, suppliers, levels] = await Promise.all([
    database
      .selectFrom("stock_item")
      .leftJoin("stock_item_minimum", "stock_item_minimum.stock_item_id", "stock_item.id")
      .select(["stock_item.id", "stock_item.name", "stock_item.sku", "stock_item_minimum.quantity", selectStockUnit()])
      .where("stock_item.id", "in", stockItemIds)
      .execute(),
    database
      .selectFrom("stock_item_supplier")
      .leftJoin(
        "stock_item_supplier_reference",
        "stock_item_supplier_reference.stock_item_supplier_id",
        "stock_item_supplier.id",
      )
      .select([
        "stock_item_supplier.stock_item_id",
        "stock_item_supplier.supplier_party_id",
        "stock_item_supplier_reference.value as supplier_reference",
        "stock_item_supplier.unit_cost_amount",
      ])
      .where("stock_item_supplier.stock_item_id", "in", stockItemIds)
      .orderBy("stock_item_supplier.unit_cost_amount")
      .orderBy("stock_item_supplier.supplier_party_id")
      .execute(),
    readStockLevels(database, stockItemIds),
  ]);
  const byId = new Map(rows.map((row) => [row.id, row]));
  return stockItemIds.flatMap((id) => {
    const row = byId.get(id);
    if (!row) return [];
    return [
      {
        id,
        name: row.name,
        sku: row.sku,
        unit: row.unit,
        minimum: row.quantity === null ? null : readQuantity(row.quantity),
        suppliers: suppliers
          .filter((supplier) => supplier.stock_item_id === id)
          .map((supplier) => ({
            supplierPartyId: supplier.supplier_party_id,
            reference: supplier.supplier_reference,
            unitCost: { amount: Number(supplier.unit_cost_amount), currency },
          })),
        level: levels[id]!,
      },
    ];
  });
}
