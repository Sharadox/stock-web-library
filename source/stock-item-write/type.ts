/** A supplier's price for a stock item, as given to write it. */
export interface StockItemSupplierInput {
  /** The supplier: party-web-library's `party` row. */
  supplierPartyId: string;
  /** The supplier's own reference for it (1–100 characters). */
  reference: string;
  /** The price of one unit before tax, in whole minor units (cents). */
  unitCostAmount: number;
}
