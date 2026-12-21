import type { PageInput } from "@sharadox/interface-web-library/page/type";

/** Which stock items to list: a page of them, those whose name or SKU holds every word searched, or those to reorder. */
export interface StockItemListInput extends PageInput {
  search?: string;
  /** Only those with a minimum whose free stock is under it. */
  belowMinimum?: boolean;
}
