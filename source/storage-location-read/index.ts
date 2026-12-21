import type { Kysely } from "kysely";
import { readQuantity } from "@sharadox/stock-web-library/quantity-check";
import { selectStockUnit } from "@sharadox/stock-web-library/stock-item-select";
import { selectStorageLocations, toStorageLocation } from "@sharadox/stock-web-library/storage-location-select";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StorageLocationStock } from "@sharadox/stock-web-library/stock/type";

/**
 * One storage location, found by its id or by its label's code (what a scanned QR label gives), with every stock
 * item there and how much, by name; or null when there is none.
 *
 * @example
 * const shelf = await readStorageLocation(database, { labelCode: "7K3M9QXZ" }); // { code: "F-03", items: [...] }
 */
export async function readStorageLocation(
  database: Kysely<StockDatabase>,
  where: { storageLocationId: string } | { labelCode: string },
): Promise<StorageLocationStock | null> {
  const query = selectStorageLocations(database);
  const row = await (
    "labelCode" in where
      ? query.where("storage_location_label.code", "=", where.labelCode)
      : query.where("storage_location.id", "=", where.storageLocationId)
  ).executeTakeFirst();
  if (!row) return null;
  const items = await database
    .selectFrom("stock_level")
    .innerJoin("stock_item", "stock_item.id", "stock_level.stock_item_id")
    .select(["stock_item.id", "stock_item.name", "stock_item.sku", "stock_level.quantity", selectStockUnit()])
    .where("stock_level.storage_location_id", "=", row.id)
    .orderBy("stock_item.name")
    .orderBy("stock_item.id")
    .execute();
  return {
    ...toStorageLocation(row),
    items: items.map((item) => ({
      stockItemId: item.id,
      name: item.name,
      sku: item.sku,
      unit: item.unit,
      quantity: readQuantity(item.quantity),
    })),
  };
}
