import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import {
  checkWarehouseIdentifier,
  insertStorageLocation,
  refuseWarehouseError,
} from "@sharadox/stock-web-library/warehouse-write";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";

/**
 * Creates a warehouse with its identifier (kebab-case, its words from the configuration), its address when given
 * (party-web-library's `address` row) and storage locations by code, in that order, each with its label. Refusals:
 * `identifier-invalid`, `identifier-taken`, `code-invalid`, `code-taken`.
 *
 * @example
 * const warehouseId = await createWarehouse(database, { identifier: "workshop", locations: ["F-01", "F-02"] });
 */
export async function createWarehouse(
  database: Kysely<StockDatabase>,
  { identifier, addressId, locations = [] }: { identifier: string; addressId?: string; locations?: readonly string[] },
): Promise<string> {
  checkWarehouseIdentifier(identifier);
  try {
    return await inTransaction(database, async (transaction) => {
      const { id } = await transaction
        .insertInto("warehouse")
        .values({ identifier })
        .returning("id")
        .executeTakeFirstOrThrow();
      if (addressId)
        await transaction.insertInto("warehouse_address").values({ warehouse_id: id, address_id: addressId }).execute();
      for (const [position, code] of locations.entries())
        await insertStorageLocation(transaction, { warehouseId: id, code, position });
      return id;
    });
  } catch (error) {
    refuseWarehouseError(error);
  }
}
