import type { Kysely } from "kysely";
import { readStockItems } from "@sharadox/stock-web-library/stock-item-select";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockItem } from "@sharadox/stock-web-library/stock/type";

/**
 * One stock item with its suppliers' prices and its stock (on hand, reserved, free, and where), or null.
 *
 * @example
 * const linen = await readStockItem(database, linenId, { currency: "EUR" });
 * linen?.level.places; // [{ warehouseIdentifier: "workshop", code: "F-03", quantity: 12.5, … }]
 */
export async function readStockItem(
  database: Kysely<StockDatabase>,
  stockItemId: string,
  options: { currency: string },
): Promise<StockItem | null> {
  const [item] = await readStockItems(database, [stockItemId], options);
  return item ?? null;
}
