import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { selectStorageLocations, toStorageLocation } from "@sharadox/stock-web-library/storage-location-select";
import {
  checkStorageLocationCode,
  insertStorageLocation,
  refuseWarehouseError,
} from "@sharadox/stock-web-library/warehouse-write";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StorageLocation } from "@sharadox/stock-web-library/stock/type";

/**
 * Adds a storage location (a shelf, a bay) to a warehouse, with its code (`A-03`), at `position` (after the others
 * unless told), and its label. Refusals: `warehouse-missing`, `code-invalid`, `code-taken`.
 *
 * @example
 * const location = await createStorageLocation(database, { warehouseId, code: "F-03" }); // { labelCode: "7K3M9QXZ", … }
 */
export async function createStorageLocation(
  database: Kysely<StockDatabase>,
  {
    warehouseId,
    code,
    position,
    createLabelCode,
  }: { warehouseId: string; code: string; position?: number; createLabelCode?: () => string },
): Promise<StorageLocation> {
  checkStorageLocationCode(code, position);
  try {
    return await inTransaction(database, async (transaction) => {
      const last = await transaction
        .selectFrom("storage_location")
        .select((expression) => expression.fn.max("position").as("position"))
        .where("warehouse_id", "=", warehouseId)
        .executeTakeFirstOrThrow();
      const { id } = await insertStorageLocation(transaction, {
        warehouseId,
        code,
        position: position ?? (last.position === null ? 0 : last.position + 1),
        createLabelCode,
      });
      return toStorageLocation(
        await selectStorageLocations(transaction).where("storage_location.id", "=", id).executeTakeFirstOrThrow(),
      );
    });
  } catch (error) {
    refuseWarehouseError(error);
  }
}
