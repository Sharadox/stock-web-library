import type { ScreenRefusal } from "@sharadox/interface-web-library/screen-action/type";
import type { StockItemName } from "@sharadox/stock-web-library/arrival-form/type";
import type { SupplierChoice } from "@sharadox/stock-web-library/stock-item-form/type";
import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";
import type { SupplierOrder } from "@sharadox/stock-web-library/stock/type";

/** A supplier order's line as the form gives it (`supplier-order-create`'s and `-update`'s `lines`). */
export interface SupplierOrderLineValues {
  stockItemId: string;
  quantity: number;
  /** The price of one unit before tax, in cents. */
  unitCostAmount: number;
}

/** What the supplier order form gives. */
export interface SupplierOrderValues {
  supplierPartyId: string;
  /** The supplier's reference for the order, trimmed (empty: none). */
  reference: string;
  lines: SupplierOrderLineValues[];
}

export interface SupplierOrderFormProperties {
  locale: StockLocale;
  /** The suppliers a new order may be for. */
  suppliers: readonly SupplierChoice[];
  /** The catalogue the lines choose from, with their suppliers' prices when known. */
  stockItems: readonly StockItemName[];
  /** What unit costs are in (ISO 4217, `EUR` unless told). */
  currency?: string;
  /** A draft to edit (its supplier stays); none for a new order. */
  order?: SupplierOrder;
  /** Save as Draft (`place` false) or Place Order (`place` true; a new order only); Save for a draft edited. */
  onSubmit: (values: SupplierOrderValues, place: boolean) => void;
  onCancel: () => void;
  /** The server is answering a Save: the buttons wait, the one pressed showing its loader. */
  pending?: boolean;
  /** The server's refusal of the last Save: a reference's shows on its field, everything typed kept. */
  refusal?: ScreenRefusal | null;
}
