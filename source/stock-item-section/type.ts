import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { StockItemValues, SupplierChoice } from "@sharadox/stock-web-library/stock-item-form/type";
import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { StockItem, StockPlace } from "@sharadox/stock-web-library/stock/type";

export interface StockItemSectionProperties {
  locale: StockLocale;
  /** The catalogue with its stock (a page of `listStockItems`), or its promise. */
  items: Promise<readonly StockItem[]> | readonly StockItem[];
  /** A warehouse identifier's words (the configuration's); the identifier itself unless given. */
  warehouseName?: (identifier: string) => string;
  /** Where a location's page is, to link each place to it. */
  locationHref?: (place: StockPlace) => string;
  /** The suppliers Add and Edit offer (each item's Supplier, reference and unit cost); without them, none. */
  suppliers?: readonly SupplierChoice[];
  /** What unit costs are in (ISO 4217, `EUR` unless told). */
  currency?: string;
  onCreate: (values: StockItemValues) => Promise<ScreenAnswer>;
  onUpdate: (values: StockItemValues & { stockItemId: string }) => Promise<ScreenAnswer>;
  /** Deletes an item; without it there is no Delete. */
  onDelete?: (stockItemId: string) => Promise<ScreenAnswer>;
  /** No heading of its own, for a page section whose heading already says it (Add Item goes to its row). */
  hideTitle?: boolean;
}
