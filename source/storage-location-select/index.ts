import type { Kysely } from "kysely";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StorageLocation } from "@sharadox/stock-web-library/stock/type";

/**
 * The query of storage locations as `StorageLocation` rows (with the warehouse's identifier and the label's code),
 * in each warehouse's order (position, then code): filter it further with `where`.
 *
 * @example
 * const rows = await selectStorageLocations(database).where("storage_location.warehouse_id", "=", warehouseId).execute();
 */
export function selectStorageLocations(database: Kysely<StockDatabase>) {
  return database
    .selectFrom("storage_location")
    .innerJoin("warehouse", "warehouse.id", "storage_location.warehouse_id")
    .innerJoin("storage_location_label", "storage_location_label.storage_location_id", "storage_location.id")
    .select([
      "storage_location.id",
      "storage_location.warehouse_id",
      "warehouse.identifier as warehouse_identifier",
      "storage_location.code",
      "storage_location.position",
      "storage_location_label.code as label_code",
    ])
    .orderBy("warehouse.identifier")
    .orderBy("storage_location.position")
    .orderBy("storage_location.code");
}

/** A row of `selectStorageLocations`. */
export interface StorageLocationRow {
  id: string;
  warehouse_id: string;
  warehouse_identifier: string;
  code: string;
  position: number;
  label_code: string;
}

/**
 * A row of `selectStorageLocations` as a `StorageLocation`.
 *
 * @example
 * const locations = rows.map(toStorageLocation);
 */
export function toStorageLocation(row: StorageLocationRow): StorageLocation {
  return {
    id: row.id,
    warehouseId: row.warehouse_id,
    warehouseIdentifier: row.warehouse_identifier,
    code: row.code,
    position: row.position,
    labelCode: row.label_code,
  };
}
