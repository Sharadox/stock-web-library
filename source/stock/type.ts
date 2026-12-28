import type { Kysely } from "kysely";
import type { Money } from "@sharadox/money-web-library/money/type";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";

/** What a stock item is counted in. */
export type StockUnit = "meter" | "square-meter" | "piece" | "kilogram";

/** A supplier's price for a stock item. */
export interface StockItemSupplier {
  /** The supplier: party-web-library's `party` row. */
  supplierPartyId: string;
  /** The supplier's own reference for it, or null when it has none. */
  reference: string | null;
  /** The price of one unit, before tax. */
  unitCost: Money;
}

/** How much of a stock item is at one storage location. */
export interface StockPlace {
  storageLocationId: string;
  warehouseId: string;
  /** The warehouse's identifier (its words come from the application). */
  warehouseIdentifier: string;
  /** The location's code (`A-03`). */
  code: string;
  quantity: number;
}

/** A stock item's stock: on hand (everywhere), reserved (set aside, not yet used or freed), free, and where. */
export interface StockLevel {
  onHand: number;
  reserved: number;
  /** On hand minus reserved (negative when more is set aside than there is). */
  free: number;
  /** Where it is, by warehouse and location code. */
  places: StockPlace[];
}

/** A thing of the company's catalogue (a fabric, a foam, a rail), with its stock. */
export interface StockItem {
  id: string;
  /** The company's own name for it. */
  name: string;
  /** Its stock keeping unit, unique (case aside). */
  sku: string;
  unit: StockUnit;
  /** The quantity under which it should be ordered again, when set. */
  minimum: number | null;
  suppliers: StockItemSupplier[];
  level: StockLevel;
}

/** A place in a warehouse (a shelf, a bay) with its code and its label's code. */
export interface StorageLocation {
  id: string;
  warehouseId: string;
  /** The warehouse's identifier. */
  warehouseIdentifier: string;
  /** Capitals and digits in words joined by hyphens (`A-03`), unique in its warehouse. */
  code: string;
  /** Its place in the warehouse's list. */
  position: number;
  /** The code its QR label carries: 8 characters of Crockford's base 32, unique everywhere. */
  labelCode: string;
}

/** A warehouse and its storage locations. */
export interface Warehouse {
  id: string;
  /** Kebab-case; its words come from the application's configuration. */
  identifier: string;
  /** Its address (party-web-library's `address` row), when it has one. */
  addressId: string | null;
  locations: StorageLocation[];
}

/** What is at a storage location: the location, and each stock item there with its quantity. */
export interface StorageLocationStock extends StorageLocation {
  items: { stockItemId: string; name: string; sku: string; unit: StockUnit; quantity: number }[];
}

/** Where a supplier order is in its life. */
export type SupplierOrderState = "draft" | "placed" | "partly-arrived" | "arrived" | "canceled";

/** Where a supplier order's line is: nothing arrived, some, or all. */
export type SupplierOrderLineState = "pending" | "partly-arrived" | "arrived";

/** Some of a line that arrived, and where it was put. */
export interface SupplierOrderArrival {
  id: string;
  quantity: number;
  storageLocationId: string;
  arrivedAt: Date;
}

/** One line of a supplier order: a stock item, how much, at what price, and what of it arrived. */
export interface SupplierOrderLine {
  id: string;
  supplierOrderId: string;
  stockItemId: string;
  quantity: number;
  unitCost: Money;
  arrivedQuantity: number;
  state: SupplierOrderLineState;
  arrivals: SupplierOrderArrival[];
}

/** An order to a supplier, with its lines. */
export interface SupplierOrder {
  id: string;
  /** Its own number (`PO-2027-0001`), unique. */
  number: string;
  /** The supplier: party-web-library's `party` row. */
  supplierPartyId: string;
  state: SupplierOrderState;
  /** The supplier's own reference for it, when known. */
  reference: string | null;
  /** The day it is expected to arrive (`yyyy-mm-dd`), when known. */
  expectedOn: string | null;
  createdAt: Date;
  placedAt: Date | null;
  canceledAt: Date | null;
  lines: SupplierOrderLine[];
  /** Every line's quantity at its price, rounded half up to whole minor units. */
  total: Money;
}

/** A supplier order's line with its order's number and state: what the platform shows for a material bought for a task. */
export interface SupplierOrderLineSummary extends SupplierOrderLine {
  number: string;
  supplierPartyId: string;
  orderState: SupplierOrderState;
  expectedOn: string | null;
}

/** What a stock movement is. */
export type StockMovementKind = "arrival" | "use" | "transfer" | "adjustment";

/** One change of stock. */
export interface StockMovement {
  id: string;
  stockItemId: string;
  kind: StockMovementKind;
  /** Signed: added (arrival, a count up) or taken (a use, a count down); a transfer's amount moved. */
  quantity: number;
  /** Where it happened (arrival, use, adjustment). */
  storageLocationId: string | null;
  /** A transfer's two locations. */
  fromLocationId: string | null;
  toLocationId: string | null;
  /** An adjustment's reason. */
  reason: string | null;
  /** The supplier order line an arrival came for. */
  supplierOrderLineId: string | null;
  createdAt: Date;
  /** Who did it (an Application Account), null for a system job. */
  createdBy: string | null;
}

/** Stock set aside. */
export interface StockReservation {
  id: string;
  stockItemId: string;
  quantity: number;
  released: boolean;
  createdAt: Date;
}

/** What happened in the stock (past tense), for the application to act on (the feed, notifications, caches). */
export type StockEvent =
  | {
      name:
        | "supplier-order-created"
        | "supplier-order-updated"
        | "supplier-order-placed"
        | "supplier-order-canceled"
        | "arrival-recorded";
      /** The order as it is after the change. */
      supplierOrder: SupplierOrder;
    }
  | { name: "stock-used" | "stock-transferred" | "stock-adjusted"; movement: StockMovement }
  | { name: "stock-reserved" | "stock-reservation-released"; reservation: StockReservation };

/** What the stock functions that write are given: the company's currency, the clock, and what to do after each change. */
export interface StockOptions {
  /** The ISO 4217 code costs are in (`EUR`). */
  currency: string;
  /** The clock (the real one unless told): the year of a new order's number. */
  now?: () => Date;
  /** What a new supplier order's number starts with (`PO-` unless told): `PO-2027-0001`. */
  supplierOrderNumberPrefix?: string;
  /**
   * Called in the change's own transaction once it is written: where an application refreshes its feed and caches or
   * tells people. A throw undoes the change.
   */
  onEvent?: (event: StockEvent, transaction: Kysely<StockDatabase>) => Promise<void>;
}
