import type { PageInput } from "@sharadox/interface-web-library/page/type";
import type { SupplierOrderState } from "@sharadox/stock-web-library/stock/type";

/** Which supplier orders to list: a page of them, newest first, in some states, of a supplier, or with a stock item. */
export interface SupplierOrderListInput extends PageInput {
  states?: readonly SupplierOrderState[];
  supplierPartyId?: string;
  stockItemId?: string;
}
