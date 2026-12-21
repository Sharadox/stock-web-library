import { sql } from "kysely";
import { createMemoryDatabase } from "@sharadox/database-web-library/memory-database";
import { migrateStock } from "@sharadox/stock-web-library/stock-migrate";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { TestStockDatabase } from "@sharadox/stock-web-library/test-stock-database/type";

/**
 * A Postgres in memory (PGlite) with the stock's tables migrated into `platform`, the connection looking there first,
 * and a stand-in for the account system's `account.application_account` (an id each): for this library's tests, and
 * for any application's tests of stock without the account system. Suppliers and addresses are other libraries'
 * (`STOCK_OUTSIDE_REFERENCES`): any UUID stands for one here.
 *
 * @example
 * const memory = await createTestStockDatabase();
 * const warehouse = await createWarehouse(memory.database, { identifier: "workshop" });
 * await memory.close();
 */
export async function createTestStockDatabase(): Promise<TestStockDatabase> {
  const memory = await createMemoryDatabase<StockDatabase>();
  const { database } = memory;
  await sql`create schema account;
    create table account.application_account (id uuid primary key default uuidv7())`.execute(database);
  await migrateStock(database);
  await sql`select set_config('search_path', 'platform, public', false)`.execute(database);
  return {
    ...memory,
    createActor: async () => {
      const { rows } = await sql<{
        id: string;
      }>`insert into account.application_account default values returning id`.execute(database);
      return rows[0]!.id;
    },
  };
}
