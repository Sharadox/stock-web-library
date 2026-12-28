import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/database-web-library/database-error-code";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";

/**
 * Deletes a storage location and its label. Refusals: `storage-location-missing`, `storage-location-in-use` (stock
 * history names it: it stays for that history).
 *
 * @example
 * await deleteStorageLocation(database, storageLocationId);
 */
export async function deleteStorageLocation(database: Kysely<StockDatabase>, storageLocationId: string): Promise<void> {
  try {
    const deleted = await database
      .deleteFrom("storage_location")
      .where("id", "=", storageLocationId)
      .executeTakeFirst();
    if (deleted.numDeletedRows === 0n) throw new StockRefusal("storage-location-missing");
  } catch (error) {
    if (["23001", "23503"].includes(databaseErrorCode(error) ?? "")) throw new StockRefusal("storage-location-in-use");
    throw error;
  }
}
