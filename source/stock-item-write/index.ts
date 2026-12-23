import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/database-web-library/database-error-code";
import { checkAmount, checkQuantity } from "@sharadox/stock-web-library/quantity-check";
import {
  LINE_MAXIMUM,
  REFERENCE_MAXIMUM_LENGTH,
  SKU_MAXIMUM_LENGTH,
  STOCK_ITEM_NAME_MAXIMUM_LENGTH,
  STOCK_UNITS,
} from "@sharadox/stock-web-library/stock";
import { UNIT_TABLES } from "@sharadox/stock-web-library/stock-item-select";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockUnit } from "@sharadox/stock-web-library/stock/type";
import type { StockItemSupplierInput } from "@sharadox/stock-web-library/stock-item-write/type";

/** Whether a text is trimmed and from 1 to `maximum` characters. */
const fits = (text: string, maximum: number) => text === text.trim() && text.length >= 1 && text.length <= maximum;

/** Whether a supplier's reference is there: an empty one counts as none. */
const given = (reference: string | null | undefined): reference is string =>
  typeof reference === "string" && reference !== "";

/**
 * Checks a stock item's name, SKU and unit (each when given), refusing `name-invalid`, `sku-invalid` or
 * `unit-invalid`.
 *
 * @example
 * checkStockItem({ name: "Linen, Natural", sku: "LIN-NAT", unit: "meter" });
 */
export function checkStockItem({ name, sku, unit }: { name?: string; sku?: string; unit?: string }): void {
  if (name !== undefined && !fits(name, STOCK_ITEM_NAME_MAXIMUM_LENGTH)) throw new StockRefusal("name-invalid");
  if (sku !== undefined && !fits(sku, SKU_MAXIMUM_LENGTH)) throw new StockRefusal("sku-invalid");
  if (unit !== undefined && !(STOCK_UNITS as readonly string[]).includes(unit)) throw new StockRefusal("unit-invalid");
}

/**
 * Checks suppliers' prices: at most `LINE_MAXIMUM`, each supplier once, a reference of 1–100 trimmed characters (an
 * empty one, null or none counts as no reference) and an amount from zero. Refuses `lines-invalid`,
 * `reference-invalid` or `amount-invalid`.
 *
 * @example
 * checkSuppliers([{ supplierPartyId, reference: "L-204", unitCostAmount: 1250 }]);
 */
export function checkSuppliers(suppliers: readonly StockItemSupplierInput[]): void {
  const parties = new Set(suppliers.map(({ supplierPartyId }) => supplierPartyId));
  if (suppliers.length > LINE_MAXIMUM || parties.size !== suppliers.length) throw new StockRefusal("lines-invalid");
  for (const { reference, unitCostAmount } of suppliers) {
    if (given(reference) && !fits(reference, REFERENCE_MAXIMUM_LENGTH)) throw new StockRefusal("reference-invalid");
    checkAmount(unitCostAmount);
  }
}

/**
 * Puts a stock item's unit (inside the caller's transaction): the old unit's row goes, the new one's comes.
 *
 * @example
 * await writeStockUnit(transaction, stockItemId, "meter");
 */
export async function writeStockUnit(transaction: Kysely<StockDatabase>, stockItemId: string, unit: StockUnit) {
  for (const table of Object.values(UNIT_TABLES))
    await transaction.deleteFrom(table).where("stock_item_id", "=", stockItemId).execute();
  await transaction.insertInto(UNIT_TABLES[unit]).values({ stock_item_id: stockItemId }).execute();
}

/**
 * Puts a stock item's suppliers' prices to exactly `suppliers` (inside the caller's transaction), each reference in
 * its presence table when there is one.
 *
 * @example
 * await writeSuppliers(transaction, stockItemId, [{ supplierPartyId, reference: "L-204", unitCostAmount: 1250 }]);
 */
export async function writeSuppliers(
  transaction: Kysely<StockDatabase>,
  stockItemId: string,
  suppliers: readonly StockItemSupplierInput[],
) {
  await transaction.deleteFrom("stock_item_supplier").where("stock_item_id", "=", stockItemId).execute();
  if (suppliers.length === 0) return;
  const rows = await transaction
    .insertInto("stock_item_supplier")
    .values(
      suppliers.map(({ supplierPartyId, unitCostAmount }) => ({
        stock_item_id: stockItemId,
        supplier_party_id: supplierPartyId,
        unit_cost_amount: unitCostAmount,
      })),
    )
    .returning(["id", "supplier_party_id"])
    .execute();
  const ids = new Map(rows.map((row) => [row.supplier_party_id, row.id]));
  const references = suppliers.flatMap(({ supplierPartyId, reference }) =>
    given(reference) ? [{ stock_item_supplier_id: ids.get(supplierPartyId)!, value: reference }] : [],
  );
  if (references.length > 0) await transaction.insertInto("stock_item_supplier_reference").values(references).execute();
}

/**
 * Puts a stock item's minimum (inside the caller's transaction): a quantity, or null for none.
 *
 * @example
 * await writeMinimum(transaction, stockItemId, 20);
 */
export async function writeMinimum(transaction: Kysely<StockDatabase>, stockItemId: string, minimum: number | null) {
  if (minimum === null) {
    await transaction.deleteFrom("stock_item_minimum").where("stock_item_id", "=", stockItemId).execute();
    return;
  }
  checkQuantity(minimum);
  await transaction
    .insertInto("stock_item_minimum")
    .values({ stock_item_id: stockItemId, quantity: minimum })
    .onConflict((conflict) => conflict.column("stock_item_id").doUpdateSet({ quantity: minimum }))
    .execute();
}

/**
 * Turns a database error from writing a stock item into its refusal (`sku-taken`), or throws it on.
 *
 * @example
 * try { … } catch (error) { refuseStockItemError(error); }
 */
export function refuseStockItemError(error: unknown): never {
  if (databaseErrorCode(error) === "23505") throw new StockRefusal("sku-taken");
  throw error;
}
