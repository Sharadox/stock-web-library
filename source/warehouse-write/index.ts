import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/database-web-library/database-error-code";
import { createLabelCode as makeLabelCode } from "@sharadox/stock-web-library/label-code-create";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";

/** A warehouse's identifier: kebab-case, up to 64 characters. */
export const WAREHOUSE_IDENTIFIER = /^(?=.{1,64}$)[a-z0-9]+(-[a-z0-9]+)*$/;

/** A storage location's code: capitals and digits in words joined by hyphens, up to 20 characters (`A-03`). */
export const STORAGE_LOCATION_CODE = /^(?=.{1,20}$)[A-Z0-9]+(-[A-Z0-9]+)*$/;

/**
 * Checks a warehouse's identifier, refusing `identifier-invalid`.
 *
 * @example
 * checkWarehouseIdentifier("workshop"); // "workshop"
 */
export function checkWarehouseIdentifier(identifier: string): string {
  if (!WAREHOUSE_IDENTIFIER.test(identifier)) throw new StockRefusal("identifier-invalid");
  return identifier;
}

/**
 * Checks a storage location's code and position (a whole number from zero), refusing `code-invalid`.
 *
 * @example
 * checkStorageLocationCode("A-03"); // "A-03"
 */
export function checkStorageLocationCode(code: string, position = 0): string {
  if (!STORAGE_LOCATION_CODE.test(code) || !Number.isSafeInteger(position) || position < 0)
    throw new StockRefusal("code-invalid");
  return code;
}

/**
 * Adds a storage location to a warehouse with its label (inside the caller's transaction), trying a new label code
 * while one is taken. Returns the location's id and label code.
 *
 * @example
 * await insertStorageLocation(transaction, { warehouseId, code: "A-03", position: 2 });
 */
export async function insertStorageLocation(
  transaction: Kysely<StockDatabase>,
  {
    warehouseId,
    code,
    position,
    createLabelCode = makeLabelCode,
  }: { warehouseId: string; code: string; position: number; createLabelCode?: () => string },
): Promise<{ id: string; labelCode: string }> {
  const { id } = await transaction
    .insertInto("storage_location")
    .values({ warehouse_id: warehouseId, code: checkStorageLocationCode(code, position), position })
    .returning("id")
    .executeTakeFirstOrThrow();
  for (;;) {
    const labelCode = createLabelCode();
    const taken = await transaction
      .selectFrom("storage_location_label")
      .select("id")
      .where("code", "=", labelCode)
      .executeTakeFirst();
    if (taken) continue;
    await transaction
      .insertInto("storage_location_label")
      .values({ storage_location_id: id, code: labelCode })
      .execute();
    return { id, labelCode };
  }
}

/**
 * Turns a database error from writing a warehouse or a location into its refusal (`identifier-taken` for a
 * warehouse's identifier, `code-taken` for a location's code, `warehouse-missing` for a location's warehouse), or
 * throws it on.
 *
 * @example
 * try { … } catch (error) { refuseWarehouseError(error); }
 */
export function refuseWarehouseError(error: unknown): never {
  const code = databaseErrorCode(error);
  if (code === "23505")
    throw new StockRefusal(String(error).includes("storage_location") ? "code-taken" : "identifier-taken");
  if (code === "23503") throw new StockRefusal("warehouse-missing");
  throw error;
}
