import type { ArrivalValues, StockItemName } from "@sharadox/stock-web-library/arrival-form/type";
import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { StorageLocation, SupplierOrder } from "@sharadox/stock-web-library/stock/type";

export interface SupplierOrderCardProperties {
  locale: StockLocale;
  order: SupplierOrder;
  /** Shown with a loader while a change of it is on its way. */
  pending?: boolean;
  /** A supplier's name (party-web-library's), by party id. */
  supplierName: (supplierPartyId: string) => string;
  stockItems: readonly StockItemName[];
  locations: readonly StorageLocation[];
  warehouseName?: (identifier: string) => string;
  /** Without one, its button isn't there. */
  onPlace?: () => void;
  /** Edits a draft's lines and reference (an Edit button on drafts). */
  onEdit?: () => void;
  onCancel?: () => void;
  onRecordArrival?: (arrival: ArrivalValues) => void;
}
