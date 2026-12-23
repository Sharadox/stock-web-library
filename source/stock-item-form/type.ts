import type { ScreenRefusal } from "@sharadox/interface-web-library/screen-action/type";
import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { StockItem, StockUnit } from "@sharadox/stock-web-library/stock/type";

/** A supplier's price for a stock item, as the form gives it (`stock-item-create`'s and `-update`'s `suppliers`). */
export interface StockItemSupplierValues {
  supplierPartyId: string;
  /** The supplier's own reference for it (may be empty). */
  reference: string;
  /** The price of one unit before tax, in cents. */
  unitCostAmount: number;
}

/** A supplier the form offers: party-web-library's party, by id and name. */
export interface SupplierChoice {
  id: string;
  name: string;
}

/**
 * What the stock item form gives: the item's own values, and, when the form offers suppliers, all its suppliers'
 * prices (the one chosen first, the item's others kept).
 */
export interface StockItemValues {
  name: string;
  sku: string;
  unit: StockUnit;
  minimum: number | null;
  suppliers?: StockItemSupplierValues[];
}

export interface StockItemFormProperties {
  locale: StockLocale;
  /** The item to edit; none to add one. */
  item?: StockItem;
  /** The suppliers to choose from: with them the form has Supplier, Supplier's Reference and Unit Cost. */
  suppliers?: readonly SupplierChoice[];
  /** What unit costs are in (ISO 4217, `EUR` unless told). */
  currency?: string;
  onSubmit: (values: StockItemValues) => void;
  onCancel: () => void;
  /** The server is answering a Save: the fields wait and Save shows its loader. */
  pending?: boolean;
  /** The server's refusal of the last Save: shown on the field it is about, everything typed kept. */
  refusal?: ScreenRefusal | null;
}

/** A field of the stock item form a refusal can be about. */
export type StockItemField = "name" | "sku" | "minimum" | "reference" | "unit-cost";
