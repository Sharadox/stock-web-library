import type { Kysely } from "kysely";
import { listWarehouses } from "@sharadox/stock-web-library/warehouse-list";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { Warehouse } from "@sharadox/stock-web-library/stock/type";

/**
 * One warehouse with its address and storage locations, or null when there is none.
 *
 * @example
 * const warehouse = await readWarehouse(database, warehouseId);
 */
export async function readWarehouse(database: Kysely<StockDatabase>, warehouseId: string): Promise<Warehouse | null> {
  const [found] = await listWarehouses(database, { warehouseIds: [warehouseId] });
  return found ?? null;
}
