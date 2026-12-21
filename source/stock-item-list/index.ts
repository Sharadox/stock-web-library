import { sql, type Kysely } from "kysely";
import { readPage } from "@sharadox/interface-web-library/page";
import { readStockItems } from "@sharadox/stock-web-library/stock-item-select";
import type { Page } from "@sharadox/interface-web-library/page/type";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockItemListInput } from "@sharadox/stock-web-library/stock-item-list/type";
import type { StockItem } from "@sharadox/stock-web-library/stock/type";

/** A text for `like` that matches itself only (its `%`, `_` and `\` escaped). */
const literal = (text: string) => text.replace(/[\\%_]/g, (character) => `\\${character}`);

/**
 * A page of the catalogue with each item's stock, by name (case aside), up to 100 at a time (`readPage`): all of it,
 * the items whose name or SKU holds every word searched (case aside), or those whose free stock is under their
 * minimum (to reorder). Throws `PageInputError` for a wrong `limit` or `cursor`.
 *
 * @example
 * const page = await listStockItems(database, { search: "linen" }, { currency: "EUR" });
 */
export async function listStockItems(
  database: Kysely<StockDatabase>,
  { search, belowMinimum, cursor, limit }: StockItemListInput,
  options: { currency: string },
): Promise<Page<StockItem>> {
  let query = database.selectFrom("stock_item").select(["stock_item.id", "stock_item.name"]);
  for (const word of search?.trim().split(/\s+/).filter(Boolean) ?? []) {
    const pattern = `%${literal(word)}%`;
    query = query.where((expression) =>
      expression.or([expression("stock_item.name", "ilike", pattern), expression("stock_item.sku", "ilike", pattern)]),
    );
  }
  if (belowMinimum)
    query = query.where(
      sql<boolean>`exists (select 1 from stock_item_minimum minimum where minimum.stock_item_id = stock_item.id
        and minimum.quantity > coalesce((select sum(level.quantity) from stock_level level
          where level.stock_item_id = stock_item.id), 0)
        - coalesce((select sum(reservation.quantity) from stock_reservation reservation
          where reservation.stock_item_id = stock_item.id and not exists (select 1 from stock_reservation_released released
            where released.stock_reservation_id = reservation.id)), 0))`,
    );
  const page = await readPage(
    query,
    [
      { expression: sql`lower(stock_item.name)`, direction: "asc", type: "text" },
      { expression: sql`stock_item.id`, direction: "asc", type: "uuid" },
    ],
    { cursor, limit },
  );
  return {
    items: await readStockItems(
      database,
      page.items.map(({ id }) => id),
      options,
    ),
    nextCursor: page.nextCursor,
  };
}
