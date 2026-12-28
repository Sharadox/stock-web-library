import type { MemoryDatabase } from "@sharadox/database-web-library/memory-database/type";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";

/** A migrated stock database in memory, with a stand-in for the account system's actors. */
export interface TestStockDatabase extends MemoryDatabase<StockDatabase> {
  /** Adds a row to the stand-in `account.application_account` (whoever acts, for the audit columns), returning its id. */
  createActor: () => Promise<string>;
}
