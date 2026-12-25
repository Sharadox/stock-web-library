import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ArrivalValues, StockItemName } from "@sharadox/stock-web-library/arrival-form/type";
import type { SupplierChoice } from "@sharadox/stock-web-library/stock-item-form/type";
import type { SupplierOrderLineValues } from "@sharadox/stock-web-library/supplier-order-form/type";
import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { StorageLocation, SupplierOrder } from "@sharadox/stock-web-library/stock/type";

/** A new supplier order, as `supplier-order-create` takes it: a draft, or placed at once. */
export interface SupplierOrderCreateValues {
  supplierPartyId: string;
  reference?: string;
  lines: SupplierOrderLineValues[];
  place: boolean;
}

/** A draft's lines and reference changed, as `supplier-order-update` takes them (null: no reference). */
export interface SupplierOrderUpdateValues {
  supplierOrderId: string;
  reference: string | null;
  lines: SupplierOrderLineValues[];
}

export interface SupplierOrderSectionProperties {
  locale: StockLocale;
  /** The orders to show (a page of `listSupplierOrders`), or its promise. */
  orders: Promise<readonly SupplierOrder[]> | readonly SupplierOrder[];
  /** A supplier's name (party-web-library's), by party id. */
  supplierName: (supplierPartyId: string) => string;
  /** The catalogue's names and units, for the lines (with their suppliers' prices, for a new order's lines). */
  stockItems: readonly StockItemName[];
  /** Where arrivals can be put. */
  locations: readonly StorageLocation[];
  warehouseName?: (identifier: string) => string;
  /** The suppliers a new order may be for: with them and `onCreate`, New Supplier Order. */
  suppliers?: readonly SupplierChoice[];
  /** What unit costs are in (ISO 4217, `EUR` unless told). */
  currency?: string;
  /** Makes a new order (New Supplier Order); without it, none. */
  onCreate?: (values: SupplierOrderCreateValues) => Promise<ScreenAnswer>;
  /** Changes a draft's lines and reference (Edit on drafts); without it, none. */
  onUpdate?: (values: SupplierOrderUpdateValues) => Promise<ScreenAnswer>;
  onPlace: (supplierOrderId: string) => Promise<ScreenAnswer>;
  onCancel: (supplierOrderId: string) => Promise<ScreenAnswer>;
  onRecordArrival: (arrival: ArrivalValues) => Promise<ScreenAnswer>;
  /** No heading of its own, for a page section whose heading already says it (New Supplier Order goes to its row). */
  hideTitle?: boolean;
}
