import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/database-web-library/database-error-code";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";

/**
 * Deletes a warehouse with its storage locations and their labels. Refusals: `warehouse-missing`, `warehouse-in-use`
 * (stock history names one of its locations: move what is there first; the history stays).
 *
 * @example
 * await deleteWarehouse(database, warehouseId);
 */
export async function deleteWarehouse(database: Kysely<StockDatabase>, warehouseId: string): Promise<void> {
  try {
    const deleted = await database.deleteFrom("warehouse").where("id", "=", warehouseId).executeTakeFirst();
    if (deleted.numDeletedRows === 0n) throw new StockRefusal("warehouse-missing");
  } catch (error) {
    if (["23001", "23503"].includes(databaseErrorCode(error) ?? "")) throw new StockRefusal("warehouse-in-use");
    throw error;
  }
}
