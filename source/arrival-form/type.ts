import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { StockUnit, StorageLocation, SupplierOrderLine } from "@sharadox/stock-web-library/stock/type";

/** A stock item as the order screens name it. */
export interface StockItemName {
  id: string;
  name: string;
  unit: StockUnit;
}

/** An arrival to record. */
export interface ArrivalValues {
  supplierOrderLineId: string;
  quantity: number;
  storageLocationId: string;
}

export interface ArrivalFormProperties {
  locale: StockLocale;
  /** The lines that still wait for something (the others are left out). */
  lines: readonly SupplierOrderLine[];
  /** The catalogue's names and units, for the lines. */
  stockItems: readonly StockItemName[];
  /** Where it can be put. */
  locations: readonly StorageLocation[];
  /** A warehouse identifier's words; the identifier itself unless given. */
  warehouseName?: (identifier: string) => string;
  onSubmit: (values: ArrivalValues) => void;
  onCancel: () => void;
}
