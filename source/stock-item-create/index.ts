import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { readStockItems } from "@sharadox/stock-web-library/stock-item-select";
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
 * Adds a stock item to the catalogue: its name (the company's own words), SKU (unique, case aside), unit, and when
 * given a minimum and suppliers' prices. Refusals: `name-invalid`, `sku-invalid`, `unit-invalid`, `sku-taken`,
 * `quantity-invalid` (the minimum), `lines-invalid`, `reference-invalid`, `amount-invalid`.
 *
 * @example
 * const linen = await createStockItem(database, { name: "Linen, Natural", sku: "LIN-NAT", unit: "meter" }, { currency: "EUR" });
 */
export async function createStockItem(
  database: Kysely<StockDatabase>,
  {
    name,
    sku,
    unit,
    minimum = null,
    suppliers = [],
  }: {
    name: string;
    sku: string;
    unit: StockUnit;
    minimum?: number | null;
    suppliers?: readonly StockItemSupplierInput[];
  },
  { currency }: { currency: string },
): Promise<StockItem> {
  checkStockItem({ name, sku, unit });
  checkSuppliers(suppliers);
  try {
    return await inTransaction(database, async (transaction) => {
      const { id } = await transaction
        .insertInto("stock_item")
        .values({ name, sku })
        .returning("id")
        .executeTakeFirstOrThrow();
      await writeStockUnit(transaction, id, unit);
      await writeMinimum(transaction, id, minimum);
      await writeSuppliers(transaction, id, suppliers);
      const [item] = await readStockItems(transaction, [id], { currency });
      return item!;
    });
  } catch (error) {
    refuseStockItemError(error);
  }
}
