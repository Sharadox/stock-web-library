/** Where stock-web-library's tables go, and what they reference outside it. */
export interface StockMigrationOptions {
  /** The schema of the tables (`platform` by default). */
  schema?: string;
  /** The table of whoever acts, which the audit columns reference (`account.application_account` by default). */
  actorTable?: string;
}

/** A column naming a thing of another library, which an application composing both may give a foreign key. */
export interface StockOutsideReference {
  table: string;
  column: string;
  /** The other library's table (`party`, `address`: party-web-library's). */
  references: string;
  /** What the key does when that thing is deleted: `restrict` (it can't go while this row names it). */
  onDelete: "restrict";
}
