import type { Kysely } from "kysely";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import { checkStorageLocationCode, refuseWarehouseError } from "@sharadox/stock-web-library/warehouse-write";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";

/**
 * Changes a storage location's code or position (its label stays). Refusals: `storage-location-missing`,
 * `code-invalid`, `code-taken`.
 *
 * @example
 * await updateStorageLocation(database, { storageLocationId, code: "F-04" });
 */
export async function updateStorageLocation(
  database: Kysely<StockDatabase>,
  { storageLocationId, code, position }: { storageLocationId: string; code?: string; position?: number },
): Promise<void> {
  if (code !== undefined || position !== undefined) checkStorageLocationCode(code ?? "A", position);
  try {
    const updated = await database
      .updateTable("storage_location")
      .set((expression) => ({
        code: code ?? expression.ref("code"),
        position: position ?? expression.ref("position"),
      }))
      .where("id", "=", storageLocationId)
      .executeTakeFirst();
    if (updated.numUpdatedRows === 0n) throw new StockRefusal("storage-location-missing");
  } catch (error) {
    if (error instanceof StockRefusal) throw error;
    refuseWarehouseError(error);
  }
}
