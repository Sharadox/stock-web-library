import { sql, type Kysely } from "kysely";
import { afterAll, beforeAll, expect, test } from "vitest";
import {
  createStockMigrations,
  STOCK_MIGRATION_TABLE,
  STOCK_OUTSIDE_REFERENCES,
  STOCK_TABLES,
} from "@sharadox/stock-web-library/stock-migration";
import { createMemoryDatabase } from "@sharadox/database-web-library/memory-database";
import { migrate } from "@sharadox/database-web-library/migration";
import { migrateStock } from "@sharadox/stock-web-library/stock-migrate";
import { createTestStockDatabase } from "@sharadox/stock-web-library/test-stock-database";
import type { TestStockDatabase } from "@sharadox/stock-web-library/test-stock-database/type";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";

let memory: TestStockDatabase;
beforeAll(async () => {
  memory = await createTestStockDatabase();
});
afterAll(() => memory.close());

type Work = (transaction: Kysely<StockDatabase>) => Promise<unknown>;
const inTransaction = (work: Work) => memory.database.transaction().execute(work);
const SUPPLIER = "0190f0b8-0000-7000-8000-000000000001";
let sequence = 0;

async function warehouse(identifier = `warehouse-${++sequence}`) {
  return (
    await memory.database.insertInto("warehouse").values({ identifier }).returning("id").executeTakeFirstOrThrow()
  ).id;
}

async function location(warehouseId: string, code = `A-${++sequence}`) {
  return (
    await memory.database
      .insertInto("storage_location")
      .values({ warehouse_id: warehouseId, code, position: 0 })
      .returning("id")
      .executeTakeFirstOrThrow()
  ).id;
}

async function item(unit: "piece" | "meter" = "meter") {
  return (await inTransaction(async (transaction) => {
    const { id } = await transaction
      .insertInto("stock_item")
      .values({ name: "Linen", sku: `LIN-${++sequence}` })
      .returning("id")
      .executeTakeFirstOrThrow();
    await transaction.insertInto(`stock_item_unit_${unit}`).values({ stock_item_id: id }).execute();
    return id;
  })) as string;
}

/** A placed order of one line. */
async function order(stockItemId: string, quantity = 10) {
  return (await inTransaction(async (transaction) => {
    const { id } = await transaction
      .insertInto("supplier_order")
      .values({ supplier_party_id: SUPPLIER, number: `PO-${++sequence}` })
      .returning("id")
      .executeTakeFirstOrThrow();
    const line = await transaction
      .insertInto("supplier_order_line")
      .values({ supplier_order_id: id, stock_item_id: stockItemId, quantity, unit_cost_amount: 1250 })
      .returning("id")
      .executeTakeFirstOrThrow();
    await transaction.insertInto("supplier_order_placed").values({ supplier_order_id: id }).execute();
    return { orderId: id, lineId: line.id };
  })) as { orderId: string; lineId: string };
}

/** A movement at a location, of a kind. */
async function move(stockItemId: string, locationId: string, quantity: number, kind: "use" | "adjustment") {
  await inTransaction(async (transaction) => {
    const { id } = await transaction
      .insertInto("stock_movement")
      .values({ stock_item_id: stockItemId, quantity })
      .returning("id")
      .executeTakeFirstOrThrow();
    if (kind === "use") await transaction.insertInto("stock_movement_use").values({ stock_movement_id: id }).execute();
    else
      await transaction
        .insertInto("stock_movement_adjustment")
        .values({ stock_movement_id: id, reason_text: "Counted." })
        .execute();
    await transaction
      .insertInto("stock_movement_location")
      .values({ stock_movement_id: id, storage_location_id: locationId })
      .execute();
  });
}

async function arrive(lineId: string, locationId: string, quantity: number, movementQuantity = quantity) {
  await inTransaction(async (transaction) => {
    const arrived = await transaction
      .insertInto("supplier_order_line_arrived")
      .values({ supplier_order_line_id: lineId, quantity, storage_location_id: locationId })
      .returning("id")
      .executeTakeFirstOrThrow();
    const line = await transaction
      .selectFrom("supplier_order_line")
      .select("stock_item_id")
      .where("id", "=", lineId)
      .executeTakeFirstOrThrow();
    const { id } = await transaction
      .insertInto("stock_movement")
      .values({ stock_item_id: line.stock_item_id, quantity: movementQuantity })
      .returning("id")
      .executeTakeFirstOrThrow();
    await transaction
      .insertInto("stock_movement_arrival")
      .values({ stock_movement_id: id, supplier_order_line_arrived_id: arrived.id })
      .execute();
    await transaction
      .insertInto("stock_movement_location")
      .values({ stock_movement_id: id, storage_location_id: locationId })
      .execute();
  });
}

const level = async (stockItemId: string) =>
  (
    await memory.database
      .selectFrom("stock_level")
      .select(["storage_location_id", "quantity"])
      .where("stock_item_id", "=", stockItemId)
      .orderBy("quantity")
      .execute()
  ).map((row) => [row.storage_location_id, Number(row.quantity)]);

test("names its migrations, record table and outside references, and refuses names that aren't plain", () => {
  expect(STOCK_MIGRATION_TABLE).toBe("stock_migration");
  expect(createStockMigrations().map(({ name }) => name)).toEqual([
    "0001-stock",
    "0002-author-delete",
    "0003-supplier-reference",
  ]);
  expect(() => createStockMigrations({ actorTable: "account.application_account; drop" })).toThrow(
    "is not a plain table name",
  );
  expect(() => createStockMigrations({ schema: "Platform" })).toThrow();
  expect(createStockMigrations({ schema: "shop" })[0]!.sql).toContain("set search_path = shop");
  expect(STOCK_OUTSIDE_REFERENCES.map(({ table, column }) => `${table}.${column}`)).toEqual([
    "warehouse_address.address_id",
    "stock_item_supplier.supplier_party_id",
    "supplier_order.supplier_party_id",
  ]);
});

test("lists every table it makes, each with the audit columns, and records itself once", async () => {
  const { rows } = await sql<{ table_name: string }>`select table_name from information_schema.tables
    where table_schema = 'platform' and table_type = 'BASE TABLE' and table_name <> ${STOCK_MIGRATION_TABLE}`.execute(
    memory.database,
  );
  expect(rows.map(({ table_name }) => table_name).sort()).toEqual([...STOCK_TABLES].sort());
  const { rows: audited } = await sql<{ count: number }>`select count(distinct table_name)::int as count
    from information_schema.columns where table_schema = 'platform' and column_name = 'last_updated_by'`.execute(
    memory.database,
  );
  expect(audited[0]!.count).toBe(STOCK_TABLES.length);
  expect(await migrateStock(memory.database)).toEqual([]);
});

test("keeps the audit columns, with the actor of the transaction", async () => {
  const actor = await memory.createActor();
  await inTransaction(async (transaction) => {
    await sql`select set_config('platform.actor', ${actor}, true)`.execute(transaction);
    await transaction.insertInto("warehouse").values({ identifier: "audited" }).execute();
  });
  const row = await memory.database
    .selectFrom("warehouse")
    .select(["created_by", "last_updated_at"])
    .where("identifier", "=", "audited")
    .executeTakeFirstOrThrow();
  expect(row).toEqual({ created_by: actor, last_updated_at: null });
});

test("refuses identifiers, codes and names that aren't shaped right, and repeats", async () => {
  await expect(memory.database.insertInto("warehouse").values({ identifier: "Main" }).execute()).rejects.toThrow();
  await memory.database.insertInto("warehouse").values({ identifier: "main" }).execute();
  await expect(memory.database.insertInto("warehouse").values({ identifier: "main" }).execute()).rejects.toThrow();
  const warehouseId = await warehouse();
  await expect(location(warehouseId, "a-01")).rejects.toThrow();
  await location(warehouseId, "A-01");
  await expect(location(warehouseId, "A-01")).rejects.toThrow();
  await location(await warehouse(), "A-01");
  const locationId = await location(warehouseId);
  await expect(
    memory.database
      .insertInto("storage_location_label")
      .values({ storage_location_id: locationId, code: "ILOU0000" })
      .execute(),
  ).rejects.toThrow();
  await memory.database
    .insertInto("storage_location_label")
    .values({ storage_location_id: locationId, code: "7K3M9QXZ" })
    .execute();
  await expect(
    memory.database.insertInto("stock_item").values({ name: " Linen", sku: "X" }).execute(),
  ).rejects.toThrow();
});

test("gives every stock item exactly one unit, checked at commit", async () => {
  await expect(
    inTransaction((transaction) => transaction.insertInto("stock_item").values({ name: "Foam", sku: "F-1" }).execute()),
  ).rejects.toThrow("type rows");
  const stockItemId = await item("piece");
  await expect(
    memory.database.insertInto("stock_item_unit_meter").values({ stock_item_id: stockItemId }).execute(),
  ).rejects.toThrow("type rows");
  await inTransaction(async (transaction) => {
    await transaction.deleteFrom("stock_item_unit_piece").where("stock_item_id", "=", stockItemId).execute();
    await transaction.insertInto("stock_item_unit_kilogram").values({ stock_item_id: stockItemId }).execute();
  });
});

test("changes a supplier order's lines only while it is a draft, and places it only with lines", async () => {
  const stockItemId = await item();
  const { orderId } = await order(stockItemId);
  await expect(
    memory.database
      .insertInto("supplier_order_line")
      .values({ supplier_order_id: orderId, stock_item_id: stockItemId, quantity: 1, unit_cost_amount: 0 })
      .execute(),
  ).rejects.toThrow("only while it is a draft");
  const { id: emptyId } = await memory.database
    .insertInto("supplier_order")
    .values({ supplier_party_id: SUPPLIER, number: "PO-EMPTY" })
    .returning("id")
    .executeTakeFirstOrThrow();
  await expect(
    memory.database.insertInto("supplier_order_placed").values({ supplier_order_id: emptyId }).execute(),
  ).rejects.toThrow("placed with lines");
  await memory.database.insertInto("supplier_order_canceled").values({ supplier_order_id: emptyId }).execute();
  await expect(
    memory.database.insertInto("supplier_order_placed").values({ supplier_order_id: emptyId }).execute(),
  ).rejects.toThrow("never once canceled");
});

test("takes arrivals for placed orders within each line, adding them to the location's stock", async () => {
  const stockItemId = await item();
  const shelf = await location(await warehouse());
  const { orderId, lineId } = await order(stockItemId, 10);
  await arrive(lineId, shelf, 4);
  await expect(arrive(lineId, shelf, 7)).rejects.toThrow("within its line");
  await arrive(lineId, shelf, 6);
  expect(await level(stockItemId)).toEqual([[shelf, 10]]);
  await expect(
    memory.database.insertInto("supplier_order_canceled").values({ supplier_order_id: orderId }).execute(),
  ).rejects.toThrow("nothing of it has arrived");
  await expect(arrive(lineId, shelf, 1)).rejects.toThrow();
  const draft = await inTransaction(async (transaction) => {
    const { id } = await transaction
      .insertInto("supplier_order")
      .values({ supplier_party_id: SUPPLIER, number: "PO-DRAFT" })
      .returning("id")
      .executeTakeFirstOrThrow();
    return (
      await transaction
        .insertInto("supplier_order_line")
        .values({ supplier_order_id: id, stock_item_id: stockItemId, quantity: 2, unit_cost_amount: 0 })
        .returning("id")
        .executeTakeFirstOrThrow()
    ).id;
  });
  await expect(arrive(draft as string, shelf, 1)).rejects.toThrow("for a placed order");
  const second = await order(stockItemId, 5);
  await expect(arrive(second.lineId, shelf, 2, 3)).rejects.toThrow("adds its quantity");
});

test("sums movements into stock per location, transfers moving it, and keeps them as history", async () => {
  const stockItemId = await item();
  const home = await warehouse();
  const [first, second] = [await location(home), await location(home)];
  await move(stockItemId, first, 8, "adjustment");
  await move(stockItemId, first, -3, "use");
  await expect(move(stockItemId, first, 1, "use")).rejects.toThrow("takes stock away");
  const transfer = async (from: string, to: string, quantity: number, located = false) =>
    inTransaction(async (transaction) => {
      const { id } = await transaction
        .insertInto("stock_movement")
        .values({ stock_item_id: stockItemId, quantity })
        .returning("id")
        .executeTakeFirstOrThrow();
      await transaction
        .insertInto("stock_movement_transfer")
        .values({ stock_movement_id: id, from_location_id: from, to_location_id: to })
        .execute();
      if (located)
        await transaction
          .insertInto("stock_movement_location")
          .values({ stock_movement_id: id, storage_location_id: from })
          .execute();
    });
  await transfer(first, second, 2);
  expect(await level(stockItemId)).toEqual([
    [second, 2],
    [first, 3],
  ]);
  await expect(transfer(first, second, -1)).rejects.toThrow("between two locations");
  await expect(transfer(first, second, 1, true)).rejects.toThrow("between two locations");
  await expect(transfer(first, first, 1)).rejects.toThrow();
  await expect(
    inTransaction(async (transaction) => {
      const { id } = await transaction
        .insertInto("stock_movement")
        .values({ stock_item_id: stockItemId, quantity: 1 })
        .returning("id")
        .executeTakeFirstOrThrow();
      await transaction.insertInto("stock_movement_use").values({ stock_movement_id: id }).execute();
    }),
  ).rejects.toThrow("at a location");
  await expect(
    memory.database
      .updateTable("stock_movement")
      .set({ quantity: 9 })
      .where("stock_item_id", "=", stockItemId)
      .execute(),
  ).rejects.toThrow("history");
  await expect(memory.database.deleteFrom("storage_location").where("id", "=", first).execute()).rejects.toThrow();
  await expect(memory.database.deleteFrom("stock_item").where("id", "=", stockItemId).execute()).rejects.toThrow();
});

test("lets a deleted account's records lose their author, while placed lines and history still never change", async () => {
  const actor = await memory.createActor();
  const stockItemId = await item();
  const shelf = await location(await warehouse());
  // The account places an order, receives part of it and records a use: its rows name it in created_by.
  await sql`select set_config('platform.actor', ${actor}, false)`.execute(memory.database);
  const { orderId, lineId } = await order(stockItemId, 10);
  await arrive(lineId, shelf, 4);
  await move(stockItemId, shelf, -1, "use");
  await sql`select set_config('platform.actor', '', false)`.execute(memory.database);
  // Deleting the account (as the account system does) sets those authors to null, through the foreign keys.
  await sql`delete from account.application_account where id = ${actor}`.execute(memory.database);
  const line = await memory.database
    .selectFrom("supplier_order_line")
    .select("created_by")
    .where("supplier_order_id", "=", orderId)
    .executeTakeFirstOrThrow();
  expect(line.created_by).toBeNull();
  // The order's own data still never changes once placed, nor does history.
  await expect(
    memory.database.updateTable("supplier_order_line").set({ quantity: 12 }).where("id", "=", lineId).execute(),
  ).rejects.toThrow("only while it is a draft");
  await expect(
    memory.database
      .updateTable("supplier_order_line_arrived")
      .set({ quantity: 3 })
      .where("supplier_order_line_id", "=", lineId)
      .execute(),
  ).rejects.toThrow("is history and never changes");
});

test("moves every supplier's reference already written into its presence table, and keeps none empty", async () => {
  const old = await createMemoryDatabase<StockDatabase>();
  try {
    await sql`create schema account;
      create table account.application_account (id uuid primary key default uuidv7());
      create schema platform; set search_path = platform, public`.execute(old.database);
    const [first, second, third] = createStockMigrations();
    await migrate(old.database, [first!, second!], { table: STOCK_MIGRATION_TABLE });
    await sql
      .raw(
        `begin;
      insert into stock_item (id, name, sku) values ('0190f0b8-0000-7000-8000-0000000000a1', 'Linen', 'LIN');
      insert into stock_item_unit_meter (stock_item_id) values ('0190f0b8-0000-7000-8000-0000000000a1');
      insert into stock_item_supplier (stock_item_id, supplier_party_id, supplier_reference, unit_cost_amount)
        values ('0190f0b8-0000-7000-8000-0000000000a1', '${SUPPLIER}', 'L-204', 1450);
      commit`,
      )
      .execute(old.database);
    expect(await migrate(old.database, [first!, second!, third!], { table: STOCK_MIGRATION_TABLE })).toEqual([
      "0003-supplier-reference",
    ]);
    const { rows } = await sql<{ value: string; columns: number }>`select reference.value,
      (select count(*)::int from information_schema.columns where table_schema = 'platform'
        and table_name = 'stock_item_supplier' and column_name = 'supplier_reference') as columns
      from stock_item_supplier_reference reference`.execute(old.database);
    expect(rows).toEqual([{ value: "L-204", columns: 0 }]);
    await expect(
      sql`insert into stock_item_supplier_reference (stock_item_supplier_id, value)
        select id, '' from stock_item_supplier`.execute(old.database),
    ).rejects.toThrow();
  } finally {
    await old.close();
  }
});
