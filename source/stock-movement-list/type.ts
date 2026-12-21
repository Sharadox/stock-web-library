import type { PageInput } from "@sharadox/interface-web-library/page/type";

/** Which movements to list: a page of them, newest first, of one stock item, one location, or both. */
export interface StockMovementListInput extends PageInput {
  stockItemId?: string;
  /** Movements at that location, transfers from or to it included. */
  storageLocationId?: string;
}
