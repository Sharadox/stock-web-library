import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { StockItem, StockUnit } from "@sharadox/stock-web-library/stock/type";

/** What the stock item form gives: the item's own values (its suppliers' prices are set elsewhere). */
export interface StockItemValues {
  name: string;
  sku: string;
  unit: StockUnit;
  minimum: number | null;
}

export interface StockItemFormProperties {
  locale: StockLocale;
  /** The item to edit; none to add one. */
  item?: StockItem;
  onSubmit: (values: StockItemValues) => void;
  onCancel: () => void;
}
