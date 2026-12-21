import { sql, type Kysely } from "kysely";
import { readQuantity } from "@sharadox/stock-web-library/quantity-check";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockMovement, StockMovementKind } from "@sharadox/stock-web-library/stock/type";

/**
 * Locks a stock item's row until the transaction ends, so its stock is read and changed by one writer at a time.
 * Refuses `stock-item-missing`.
 *
 * @example
 * await lockStockItem(transaction, stockItemId);
 */
export async function lockStockItem(transaction: Kysely<StockDatabase>, stockItemId: string): Promise<void> {
  const found = await transaction
    .selectFrom("stock_item")
    .select("id")
    .where("id", "=", stockItemId)
    .forUpdate()
    .executeTakeFirst();
  if (!found) throw new StockRefusal("stock-item-missing");
}

/**
 * Refuses `storage-location-missing` unless every location given exists.
 *
 * @example
 * await checkLocations(transaction, [fromId, toId]);
 */
export async function checkLocations(transaction: Kysely<StockDatabase>, ids: readonly string[]): Promise<void> {
  const found = await transaction.selectFrom("storage_location").select("id").where("id", "in", ids).execute();
  if (found.length !== new Set(ids).size) throw new StockRefusal("storage-location-missing");
}

/**
 * How much of a stock item is at a location now.
 *
 * @example
 * await quantityAt(transaction, stockItemId, storageLocationId); // 12.5
 */
export async function quantityAt(
  transaction: Kysely<StockDatabase>,
  stockItemId: string,
  storageLocationId: string,
): Promise<number> {
  const row = await transaction
    .selectFrom("stock_level")
    .select("quantity")
    .where("stock_item_id", "=", stockItemId)
    .where("storage_location_id", "=", storageLocationId)
    .executeTakeFirst();
  return readQuantity(row?.quantity ?? null);
}

/** What a movement is made of. */
export type MovementInput =
  | { kind: "use"; stockItemId: string; quantity: number; storageLocationId: string }
  | { kind: "adjustment"; stockItemId: string; quantity: number; storageLocationId: string; reason: string }
  | { kind: "arrival"; stockItemId: string; quantity: number; storageLocationId: string; arrivedId: string }
  | { kind: "transfer"; stockItemId: string; quantity: number; fromLocationId: string; toLocationId: string };

/**
 * Writes a movement of its kind (inside the caller's transaction) and returns its id.
 *
 * @example
 * await insertMovement(transaction, { kind: "use", stockItemId, quantity: -2, storageLocationId });
 */
export async function insertMovement(transaction: Kysely<StockDatabase>, input: MovementInput): Promise<string> {
  const { id } = await transaction
    .insertInto("stock_movement")
    .values({ stock_item_id: input.stockItemId, quantity: input.quantity })
    .returning("id")
    .executeTakeFirstOrThrow();
  if (input.kind === "transfer") {
    await transaction
      .insertInto("stock_movement_transfer")
      .values({ stock_movement_id: id, from_location_id: input.fromLocationId, to_location_id: input.toLocationId })
      .execute();
    return id;
  }
  if (input.kind === "use")
    await transaction.insertInto("stock_movement_use").values({ stock_movement_id: id }).execute();
  else if (input.kind === "adjustment")
    await transaction
      .insertInto("stock_movement_adjustment")
      .values({ stock_movement_id: id, reason_text: input.reason })
      .execute();
  else
    await transaction
      .insertInto("stock_movement_arrival")
      .values({ stock_movement_id: id, supplier_order_line_arrived_id: input.arrivedId })
      .execute();
  await transaction
    .insertInto("stock_movement_location")
    .values({ stock_movement_id: id, storage_location_id: input.storageLocationId })
    .execute();
  return id;
}

/**
 * The query of movements as rows for `toStockMovement`, newest first: filter it further with `where`.
 *
 * @example
 * const row = await selectMovements(database).where("stock_movement.id", "=", id).executeTakeFirstOrThrow();
 */
export function selectMovements(database: Kysely<StockDatabase>) {
  return database
    .selectFrom("stock_movement")
    .leftJoin("stock_movement_location", "stock_movement_location.stock_movement_id", "stock_movement.id")
    .leftJoin("stock_movement_transfer", "stock_movement_transfer.stock_movement_id", "stock_movement.id")
    .leftJoin("stock_movement_adjustment", "stock_movement_adjustment.stock_movement_id", "stock_movement.id")
    .leftJoin("stock_movement_arrival", "stock_movement_arrival.stock_movement_id", "stock_movement.id")
    .leftJoin(
      "supplier_order_line_arrived",
      "supplier_order_line_arrived.id",
      "stock_movement_arrival.supplier_order_line_arrived_id",
    )
    .select([
      "stock_movement.id",
      "stock_movement.stock_item_id",
      "stock_movement.quantity",
      "stock_movement.created_at",
      "stock_movement.created_by",
      "stock_movement_location.storage_location_id",
      "stock_movement_transfer.from_location_id",
      "stock_movement_transfer.to_location_id",
      "stock_movement_adjustment.reason_text",
      "supplier_order_line_arrived.supplier_order_line_id",
      sql<StockMovementKind>`case
        when stock_movement_arrival.id is not null then 'arrival'
        when stock_movement_transfer.id is not null then 'transfer'
        when stock_movement_adjustment.id is not null then 'adjustment'
        else 'use' end`.as("kind"),
    ])
    .orderBy("stock_movement.created_at", "desc")
    .orderBy("stock_movement.id", "desc");
}

/** A row of `selectMovements`. */
type MovementRow = Awaited<ReturnType<ReturnType<typeof selectMovements>["executeTakeFirstOrThrow"]>>;

/**
 * A row of `selectMovements` as a `StockMovement`.
 *
 * @example
 * const movements = rows.map(toStockMovement);
 */
export function toStockMovement(row: MovementRow): StockMovement {
  return {
    id: row.id,
    stockItemId: row.stock_item_id,
    kind: row.kind,
    quantity: readQuantity(row.quantity),
    storageLocationId: row.storage_location_id,
    fromLocationId: row.from_location_id,
    toLocationId: row.to_location_id,
    reason: row.reason_text,
    supplierOrderLineId: row.supplier_order_line_id,
    createdAt: row.created_at,
    createdBy: row.created_by,
  };
}

/**
 * One movement as a `StockMovement` (inside the caller's transaction, so it sees what it just wrote).
 *
 * @example
 * const movement = await readMovement(transaction, movementId);
 */
export async function readMovement(transaction: Kysely<StockDatabase>, movementId: string): Promise<StockMovement> {
  return toStockMovement(
    await selectMovements(transaction).where("stock_movement.id", "=", movementId).executeTakeFirstOrThrow(),
  );
}
