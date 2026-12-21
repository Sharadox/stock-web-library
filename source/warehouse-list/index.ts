import type { Kysely } from "kysely";
import { selectStorageLocations, toStorageLocation } from "@sharadox/stock-web-library/storage-location-select";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { Warehouse } from "@sharadox/stock-web-library/stock/type";

/**
 * Every warehouse (or those named), by identifier, with its address and its storage locations in order.
 *
 * @example
 * const warehouses = await listWarehouses(database); // [{ id, identifier: "workshop", addressId, locations: [...] }]
 */
export async function listWarehouses(
  database: Kysely<StockDatabase>,
  { warehouseIds }: { warehouseIds?: readonly string[] } = {},
): Promise<Warehouse[]> {
  let warehouses = database
    .selectFrom("warehouse")
    .leftJoin("warehouse_address", "warehouse_address.warehouse_id", "warehouse.id")
    .select(["warehouse.id", "warehouse.identifier", "warehouse_address.address_id"])
    .orderBy("warehouse.identifier");
  let locations = selectStorageLocations(database);
  if (warehouseIds) {
    if (warehouseIds.length === 0) return [];
    warehouses = warehouses.where("warehouse.id", "in", warehouseIds);
    locations = locations.where("storage_location.warehouse_id", "in", warehouseIds);
  }
  const [rows, located] = await Promise.all([warehouses.execute(), locations.execute()]);
  return rows.map((row) => ({
    id: row.id,
    identifier: row.identifier,
    addressId: row.address_id,
    locations: located.filter((location) => location.warehouse_id === row.id).map(toStorageLocation),
  }));
}
