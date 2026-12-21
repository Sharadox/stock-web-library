import { sql, type Kysely } from "kysely";
import { checkAmount, checkQuantity } from "@sharadox/stock-web-library/quantity-check";
import { LINE_MAXIMUM, REFERENCE_MAXIMUM_LENGTH } from "@sharadox/stock-web-library/stock";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { SupplierOrderState } from "@sharadox/stock-web-library/stock/type";
import type { SupplierOrderLineInput } from "@sharadox/stock-web-library/supplier-order-write/type";

/** A supplier order's number: capitals and digits in words joined by hyphens, up to 32 characters. */
export const SUPPLIER_ORDER_NUMBER = /^(?=.{1,32}$)[A-Z0-9]+(-[A-Z0-9]+)*$/;

/** A day, `yyyy-mm-dd`, that exists. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks a supplier order's lines: from 1 to `LINE_MAXIMUM`, each with a quantity and an amount. Refuses
 * `lines-invalid`, `quantity-invalid` or `amount-invalid`.
 *
 * @example
 * checkLines([{ stockItemId, quantity: 12, unitCostAmount: 1250 }]);
 */
export function checkLines(lines: readonly SupplierOrderLineInput[]): void {
  if (lines.length === 0 || lines.length > LINE_MAXIMUM) throw new StockRefusal("lines-invalid");
  for (const { quantity, unitCostAmount } of lines) {
    checkQuantity(quantity);
    checkAmount(unitCostAmount);
  }
}

/**
 * Checks a supplier's reference (1–100 trimmed characters) and an expected day (`yyyy-mm-dd`), each when given.
 * Refuses `reference-invalid` or `date-invalid`.
 *
 * @example
 * checkOrderDetails({ reference: "ENC-5521", expectedOn: "2027-02-01" });
 */
export function checkOrderDetails({
  reference,
  expectedOn,
}: {
  reference?: string | null;
  expectedOn?: string | null;
}) {
  if (
    typeof reference === "string" &&
    (reference !== reference.trim() || reference.length === 0 || reference.length > REFERENCE_MAXIMUM_LENGTH)
  )
    throw new StockRefusal("reference-invalid");
  if (
    typeof expectedOn === "string" &&
    (!DAY.test(expectedOn) || new Date(`${expectedOn}T00:00:00Z`).toISOString().slice(0, 10) !== expectedOn)
  )
    throw new StockRefusal("date-invalid");
}

/**
 * Puts a draft's lines to exactly `lines` (inside the caller's transaction). Refuses `stock-item-missing`.
 *
 * @example
 * await writeLines(transaction, orderId, [{ stockItemId, quantity: 12, unitCostAmount: 1250 }]);
 */
export async function writeLines(
  transaction: Kysely<StockDatabase>,
  supplierOrderId: string,
  lines: readonly SupplierOrderLineInput[],
): Promise<void> {
  const wanted = [...new Set(lines.map(({ stockItemId }) => stockItemId))];
  const found = await transaction.selectFrom("stock_item").select("id").where("id", "in", wanted).execute();
  if (found.length !== wanted.length) throw new StockRefusal("stock-item-missing");
  await transaction.deleteFrom("supplier_order_line").where("supplier_order_id", "=", supplierOrderId).execute();
  await transaction
    .insertInto("supplier_order_line")
    .values(
      lines.map(({ stockItemId, quantity, unitCostAmount }) => ({
        supplier_order_id: supplierOrderId,
        stock_item_id: stockItemId,
        quantity,
        unit_cost_amount: unitCostAmount,
      })),
    )
    .execute();
}

/**
 * Puts or removes (`null`) a supplier order's reference and expected day (inside the caller's transaction); each
 * left undefined stays.
 *
 * @example
 * await writeOrderDetails(transaction, orderId, { reference: "ENC-5521", expectedOn: null });
 */
export async function writeOrderDetails(
  transaction: Kysely<StockDatabase>,
  supplierOrderId: string,
  { reference, expectedOn }: { reference?: string | null; expectedOn?: string | null },
): Promise<void> {
  if (reference === null)
    await transaction.deleteFrom("supplier_order_reference").where("supplier_order_id", "=", supplierOrderId).execute();
  else if (reference !== undefined)
    await transaction
      .insertInto("supplier_order_reference")
      .values({ supplier_order_id: supplierOrderId, value: reference })
      .onConflict((conflict) => conflict.column("supplier_order_id").doUpdateSet({ value: reference }))
      .execute();
  if (expectedOn === null)
    await transaction.deleteFrom("supplier_order_expected").where("supplier_order_id", "=", supplierOrderId).execute();
  else if (expectedOn !== undefined)
    await transaction
      .insertInto("supplier_order_expected")
      .values({ supplier_order_id: supplierOrderId, date: expectedOn })
      .onConflict((conflict) => conflict.column("supplier_order_id").doUpdateSet({ date: expectedOn }))
      .execute();
}

/**
 * Locks a supplier order's row until the transaction ends and returns its state. Refuses `supplier-order-missing`.
 *
 * @example
 * const state = await lockSupplierOrder(transaction, orderId); // "draft"
 */
export async function lockSupplierOrder(
  transaction: Kysely<StockDatabase>,
  supplierOrderId: string,
): Promise<SupplierOrderState> {
  const found = await transaction
    .selectFrom("supplier_order")
    .select("id")
    .where("id", "=", supplierOrderId)
    .forUpdate()
    .executeTakeFirst();
  if (!found) throw new StockRefusal("supplier-order-missing");
  const { rows } = await sql<{
    state: SupplierOrderState;
  }>`select supplier_order_state(${supplierOrderId}::uuid) as state`.execute(transaction);
  return rows[0]!.state;
}

/**
 * The next supplier order number of the year (`<prefix><year>-<4 digits>`: `PO-2027-0001`), taken behind a lock so
 * two orders never get the same one.
 *
 * @example
 * await nextOrderNumber(transaction, "PO-", new Date("2027-03-01")); // "PO-2027-0001"
 */
export async function nextOrderNumber(transaction: Kysely<StockDatabase>, prefix: string, now: Date): Promise<string> {
  const start = `${prefix}${now.getUTCFullYear()}-`;
  await sql`select pg_advisory_xact_lock(hashtext('supplier_order_number'))`.execute(transaction);
  const from = start.length + 1;
  const { rows } = await sql<{ last: number | null }>`select max(substring(number from ${from}::int)::int) as last
    from supplier_order where starts_with(number, ${start}::text) and substring(number from ${from}::int) ~ '^[0-9]+$'`.execute(
    transaction,
  );
  return `${start}${String((rows[0]!.last ?? 0) + 1).padStart(4, "0")}`;
}
