/** A supplier order's line, as given to write it. */
export interface SupplierOrderLineInput {
  stockItemId: string;
  /** How much (up to three decimals, in the stock item's unit). */
  quantity: number;
  /** The price of one unit before tax, in whole minor units (cents). */
  unitCostAmount: number;
}
