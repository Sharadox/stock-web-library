import type { ScreenAnswer, ScreenActionWords } from "@sharadox/interface-web-library/screen-action/type";
import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { StorageLocation, Warehouse } from "@sharadox/stock-web-library/stock/type";

export interface WarehouseCardProperties {
  locale: StockLocale;
  warehouse: Warehouse;
  /** Shown with a loader while its addition or removal is on its way. */
  pending?: boolean;
  /** A warehouse identifier's words; the identifier itself unless given. */
  warehouseName?: (identifier: string) => string;
  /** Where the warehouse's label sheet is (Print Labels); without it there is no Print Labels. */
  labelHref?: (warehouse: Warehouse) => string;
  /** Where a location's page is, to link each location to it. */
  locationHref?: (location: StorageLocation) => string;
  /** Deletes the warehouse; without it there is no Delete. */
  onDelete?: () => void;
  onCreateLocation: (location: { warehouseId: string; code: string }) => Promise<ScreenAnswer>;
  onDeleteLocation?: (storageLocationId: string) => Promise<ScreenAnswer>;
  /** The notifications' words (the section's). */
  words: ScreenActionWords;
}
