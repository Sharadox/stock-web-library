import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import { checkWarehouseIdentifier, refuseWarehouseError } from "@sharadox/stock-web-library/warehouse-write";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";

/**
 * Changes a warehouse's identifier, or its address (`null` removes it). Refusals: `warehouse-missing`,
 * `identifier-invalid`, `identifier-taken`.
 *
 * @example
 * await updateWarehouse(database, { warehouseId, identifier: "main-store", addressId: null });
 */
export async function updateWarehouse(
  database: Kysely<StockDatabase>,
  { warehouseId, identifier, addressId }: { warehouseId: string; identifier?: string; addressId?: string | null },
): Promise<void> {
  if (identifier !== undefined) checkWarehouseIdentifier(identifier);
  try {
    await inTransaction(database, async (transaction) => {
      const found = await transaction
        .selectFrom("warehouse")
        .select("id")
        .where("id", "=", warehouseId)
        .forUpdate()
        .executeTakeFirst();
      if (!found) throw new StockRefusal("warehouse-missing");
      if (identifier !== undefined)
        await transaction.updateTable("warehouse").set({ identifier }).where("id", "=", warehouseId).execute();
      if (addressId === null)
        await transaction.deleteFrom("warehouse_address").where("warehouse_id", "=", warehouseId).execute();
      else if (addressId !== undefined)
        await transaction
          .insertInto("warehouse_address")
          .values({ warehouse_id: warehouseId, address_id: addressId })
          .onConflict((conflict) => conflict.column("warehouse_id").doUpdateSet({ address_id: addressId }))
          .execute();
    });
  } catch (error) {
    if (error instanceof StockRefusal) throw error;
    refuseWarehouseError(error);
  }
}
