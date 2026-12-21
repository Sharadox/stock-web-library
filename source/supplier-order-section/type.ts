import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ArrivalValues, StockItemName } from "@sharadox/stock-web-library/arrival-form/type";
import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { StorageLocation, SupplierOrder } from "@sharadox/stock-web-library/stock/type";

export interface SupplierOrderSectionProperties {
  locale: StockLocale;
  /** The orders to show (a page of `listSupplierOrders`), or its promise. */
  orders: Promise<readonly SupplierOrder[]> | readonly SupplierOrder[];
  /** A supplier's name (party-web-library's), by party id. */
  supplierName: (supplierPartyId: string) => string;
  /** The catalogue's names and units, for the lines. */
  stockItems: readonly StockItemName[];
  /** Where arrivals can be put. */
  locations: readonly StorageLocation[];
  warehouseName?: (identifier: string) => string;
  onPlace: (supplierOrderId: string) => Promise<ScreenAnswer>;
  onCancel: (supplierOrderId: string) => Promise<ScreenAnswer>;
  onRecordArrival: (arrival: ArrivalValues) => Promise<ScreenAnswer>;
}
