import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { readStockItems } from "@sharadox/stock-web-library/stock-item-select";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import {
  checkStockItem,
  checkSuppliers,
  refuseStockItemError,
  writeMinimum,
  writeStockUnit,
  writeSuppliers,
} from "@sharadox/stock-web-library/stock-item-write";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockItem, StockUnit } from "@sharadox/stock-web-library/stock/type";
import type { StockItemSupplierInput } from "@sharadox/stock-web-library/stock-item-write/type";

/**
 * Changes a stock item: its name, SKU, unit (only while nothing was ordered or moved, so no quantity changes its
 * meaning), minimum (`null` removes it) or suppliers' prices (as a whole). Refusals: `stock-item-missing`,
 * `stock-item-in-use` (a unit change), and those of `createStockItem`.
 *
 * @example
 * await updateStockItem(database, { stockItemId, minimum: 20 }, { currency: "EUR" });
 */
export async function updateStockItem(
  database: Kysely<StockDatabase>,
  {
    stockItemId,
    name,
    sku,
    unit,
    minimum,
    suppliers,
  }: {
    stockItemId: string;
    name?: string;
    sku?: string;
    unit?: StockUnit;
    minimum?: number | null;
    suppliers?: readonly StockItemSupplierInput[];
  },
  { currency }: { currency: string },
): Promise<StockItem> {
  checkStockItem({ name, sku, unit });
  if (suppliers) checkSuppliers(suppliers);
  try {
    return await inTransaction(database, async (transaction) => {
      const [current] = await readStockItems(transaction, [stockItemId], { currency });
      if (!current) throw new StockRefusal("stock-item-missing");
      if (name !== undefined || sku !== undefined)
        await transaction
          .updateTable("stock_item")
          .set({ name: name ?? current.name, sku: sku ?? current.sku })
          .where("id", "=", stockItemId)
          .execute();
      if (unit !== undefined && unit !== current.unit) {
        const used = await transaction
          .selectFrom("stock_movement")
          .select("id")
          .where("stock_item_id", "=", stockItemId)
          .union(transaction.selectFrom("supplier_order_line").select("id").where("stock_item_id", "=", stockItemId))
          .union(transaction.selectFrom("stock_reservation").select("id").where("stock_item_id", "=", stockItemId))
          .executeTakeFirst();
        if (used) throw new StockRefusal("stock-item-in-use");
        await writeStockUnit(transaction, stockItemId, unit);
      }
      if (minimum !== undefined) await writeMinimum(transaction, stockItemId, minimum);
      if (suppliers) await writeSuppliers(transaction, stockItemId, suppliers);
      const [item] = await readStockItems(transaction, [stockItemId], { currency });
      return item!;
    });
  } catch (error) {
    refuseStockItemError(error);
  }
}
