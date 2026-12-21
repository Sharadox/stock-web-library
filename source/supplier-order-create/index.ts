import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/database-web-library/database-error-code";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import { readSupplierOrders } from "@sharadox/stock-web-library/supplier-order-select";
import {
  checkLines,
  checkOrderDetails,
  nextOrderNumber,
  SUPPLIER_ORDER_NUMBER,
  writeLines,
  writeOrderDetails,
} from "@sharadox/stock-web-library/supplier-order-write";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockOptions, SupplierOrder } from "@sharadox/stock-web-library/stock/type";
import type { SupplierOrderLineInput } from "@sharadox/stock-web-library/supplier-order-write/type";

/**
 * Creates a supplier order as a draft with its lines, its number (the next of the year, `PO-2027-0001`, unless
 * given), and the supplier's reference and the expected day when known; `place: true` places it at once. Refusals:
 * `number-invalid`, `number-taken`, `lines-invalid`, `quantity-invalid`, `amount-invalid`, `reference-invalid`,
 * `date-invalid`, `stock-item-missing`. Calls `onEvent` with `supplier-order-created` (and `supplier-order-placed`).
 *
 * @example
 * const order = await createSupplierOrder(database, { supplierPartyId, lines: [{ stockItemId, quantity: 12, unitCostAmount: 1250 }] }, options);
 */
export async function createSupplierOrder(
  database: Kysely<StockDatabase>,
  {
    supplierPartyId,
    number,
    reference,
    expectedOn,
    lines,
    place = false,
  }: {
    supplierPartyId: string;
    number?: string;
    reference?: string;
    expectedOn?: string;
    lines: readonly SupplierOrderLineInput[];
    place?: boolean;
  },
  { currency, now = () => new Date(), supplierOrderNumberPrefix = "PO-", onEvent }: StockOptions,
): Promise<SupplierOrder> {
  if (number !== undefined && !SUPPLIER_ORDER_NUMBER.test(number)) throw new StockRefusal("number-invalid");
  checkLines(lines);
  checkOrderDetails({ reference, expectedOn });
  try {
    return await inTransaction(database, async (transaction) => {
      const { id } = await transaction
        .insertInto("supplier_order")
        .values({
          supplier_party_id: supplierPartyId,
          number: number ?? (await nextOrderNumber(transaction, supplierOrderNumberPrefix, now())),
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      await writeLines(transaction, id, lines);
      await writeOrderDetails(transaction, id, { reference, expectedOn });
      const read = async () => (await readSupplierOrders(transaction, [id], { currency }))[0]!;
      await onEvent?.({ name: "supplier-order-created", supplierOrder: await read() }, transaction);
      if (!place) return read();
      await transaction.insertInto("supplier_order_placed").values({ supplier_order_id: id }).execute();
      const placed = await read();
      await onEvent?.({ name: "supplier-order-placed", supplierOrder: placed }, transaction);
      return placed;
    });
  } catch (error) {
    if (databaseErrorCode(error) === "23505") throw new StockRefusal("number-taken");
    throw error;
  }
}
