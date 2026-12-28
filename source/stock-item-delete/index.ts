import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/database-web-library/database-error-code";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";

/**
 * Deletes a stock item from the catalogue with its suppliers' prices. Refusals: `stock-item-missing`,
 * `stock-item-in-use` (an order line, a movement or a reservation names it: it stays for that history).
 *
 * @example
 * await deleteStockItem(database, stockItemId);
 */
export async function deleteStockItem(database: Kysely<StockDatabase>, stockItemId: string): Promise<void> {
  try {
    const deleted = await database.deleteFrom("stock_item").where("id", "=", stockItemId).executeTakeFirst();
    if (deleted.numDeletedRows === 0n) throw new StockRefusal("stock-item-missing");
  } catch (error) {
    if (["23001", "23503"].includes(databaseErrorCode(error) ?? "")) throw new StockRefusal("stock-item-in-use");
    throw error;
  }
}
