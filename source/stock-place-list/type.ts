import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { StockPlace, StockUnit } from "@sharadox/stock-web-library/stock/type";

export interface StockPlaceListProperties {
  locale: StockLocale;
  /** Where the stock is (a `StockLevel`'s `places`). */
  places: readonly StockPlace[];
  unit: StockUnit;
  /** A warehouse identifier's words (the configuration's); the identifier itself unless given. */
  warehouseName?: (identifier: string) => string;
  /** Where a location's page is, to link each place to it. */
  locationHref?: (place: StockPlace) => string;
}
