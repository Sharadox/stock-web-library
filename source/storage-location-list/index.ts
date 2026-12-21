import type { Kysely } from "kysely";
import { selectStorageLocations, toStorageLocation } from "@sharadox/stock-web-library/storage-location-select";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StorageLocation } from "@sharadox/stock-web-library/stock/type";

/**
 * The storage locations of every warehouse (or of one), by warehouse identifier, then position and code.
 *
 * @example
 * const locations = await listStorageLocations(database, { warehouseId });
 */
export async function listStorageLocations(
  database: Kysely<StockDatabase>,
  { warehouseId }: { warehouseId?: string } = {},
): Promise<StorageLocation[]> {
  let query = selectStorageLocations(database);
  if (warehouseId) query = query.where("storage_location.warehouse_id", "=", warehouseId);
  return (await query.execute()).map(toStorageLocation);
}
