import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { StorageLocation, Warehouse } from "@sharadox/stock-web-library/stock/type";

export interface WarehouseSectionProperties {
  locale: StockLocale;
  /** Every warehouse with its locations (`listWarehouses`), or its promise. */
  warehouses: Promise<readonly Warehouse[]> | readonly Warehouse[];
  /** A warehouse identifier's words (the configuration's); the identifier itself unless given. */
  warehouseName?: (identifier: string) => string;
  /** Where a warehouse's label sheet is (Print Labels). */
  labelHref?: (warehouse: Warehouse) => string;
  /** Where a location's page is. */
  locationHref?: (location: StorageLocation) => string;
  onCreateWarehouse: (warehouse: { identifier: string }) => Promise<ScreenAnswer>;
  onDeleteWarehouse?: (warehouseId: string) => Promise<ScreenAnswer>;
  onCreateLocation: (location: { warehouseId: string; code: string }) => Promise<ScreenAnswer>;
  onDeleteLocation?: (storageLocationId: string) => Promise<ScreenAnswer>;
  /** No heading of its own, for a page section whose heading already says it (Add Warehouse goes to that heading's row). */
  hideTitle?: boolean;
}
