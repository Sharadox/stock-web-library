import type { ReactNode } from "react";
import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { StockItem, StorageLocationStock } from "@sharadox/stock-web-library/stock/type";

/** A move of stock into this location. */
export interface TransferValues {
  stockItemId: string;
  fromStorageLocationId: string;
  toStorageLocationId: string;
  quantity: number;
}

export interface StorageLocationCardProperties {
  locale: StockLocale;
  /** The location and what is there (`readStorageLocation`, found by its label's code). */
  location: StorageLocationStock;
  /** The catalogue with where each item is, to move some of it here; without it there is no Move Here. */
  stockItems?: readonly StockItem[];
  warehouseName?: (identifier: string) => string;
  onTransfer?: (transfer: TransferValues) => Promise<ScreenAnswer>;
  /** The application's own pieces about this location (a client's items kept there, the jobs waiting on them). */
  children?: ReactNode;
}
