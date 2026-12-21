import type {
  StockMovementKind,
  StockUnit,
  SupplierOrderLineState,
  SupplierOrderState,
} from "@sharadox/stock-web-library/stock/type";

/** Every unit a stock item is counted in. */
export const STOCK_UNITS = ["meter", "square-meter", "piece", "kilogram"] as const satisfies readonly StockUnit[];

/** Every state of a supplier order, in the order of its life. */
export const SUPPLIER_ORDER_STATES = [
  "draft",
  "placed",
  "partly-arrived",
  "arrived",
  "canceled",
] as const satisfies readonly SupplierOrderState[];

/** Every state of a supplier order's line. */
export const SUPPLIER_ORDER_LINE_STATES = [
  "pending",
  "partly-arrived",
  "arrived",
] as const satisfies readonly SupplierOrderLineState[];

/** Every kind of stock movement. */
export const STOCK_MOVEMENT_KINDS = [
  "arrival",
  "use",
  "transfer",
  "adjustment",
] as const satisfies readonly StockMovementKind[];

/** The longest stock item name. */
export const STOCK_ITEM_NAME_MAXIMUM_LENGTH = 200;

/** The longest stock keeping unit (SKU). */
export const SKU_MAXIMUM_LENGTH = 64;

/** The longest reference (a supplier's for an item, or for an order). */
export const REFERENCE_MAXIMUM_LENGTH = 100;

/** The longest reason for an adjustment. */
export const REASON_MAXIMUM_LENGTH = 2000;

/** The largest quantity (`numeric(12,3)`). */
export const QUANTITY_MAXIMUM = 999_999_999.999;

/** The most lines a supplier order has, and the most suppliers a stock item has. */
export const LINE_MAXIMUM = 200;
