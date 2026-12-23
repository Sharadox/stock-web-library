import type { ColumnType, Generated } from "kysely";

/** The four audit columns every table has, kept by the audit trigger. */
export interface AuditColumns {
  created_at: ColumnType<Date, Date | string | undefined, never>;
  created_by: ColumnType<string | null, string | null | undefined, never>;
  last_updated_at: ColumnType<Date | null, never, never>;
  last_updated_by: ColumnType<string | null, never, never>;
}

/** A row's own id: a UUIDv7 the database makes unless given. */
export interface Row extends AuditColumns {
  id: Generated<string>;
}

/** A quantity (`numeric(12,3)`): read back as text, written as a number or text. */
export type QuantityColumn = ColumnType<string, number | string, number | string>;

/** An amount in minor units (`bigint`): read back as text, written as a number. */
export type AmountColumn = ColumnType<string, number | string, number | string>;

/** A day (`date`, `yyyy-mm-dd`). */
export type DayColumn = ColumnType<Date | string, string, string>;

export interface WarehouseTable extends Row {
  identifier: string;
}

export interface WarehouseAddressTable extends Row {
  warehouse_id: string;
  /** party-web-library's `address` row, named by id only (`STOCK_OUTSIDE_REFERENCES`). */
  address_id: string;
}

export interface StorageLocationTable extends Row {
  warehouse_id: string;
  code: string;
  position: number;
}

export interface StorageLocationLabelTable extends Row {
  storage_location_id: string;
  code: string;
}

export interface StockItemTable extends Row {
  name: string;
  sku: string;
}

/** A table holding nothing but the stock item it marks (its unit). */
export interface StockItemMark extends Row {
  stock_item_id: string;
}

export interface StockItemSupplierTable extends Row {
  stock_item_id: string;
  /** party-web-library's `party` row, named by id only. */
  supplier_party_id: string;
  unit_cost_amount: AmountColumn;
}

/** A supplier's own reference for a stock item, when it has one (a presence table). */
export interface StockItemSupplierReferenceTable extends Row {
  stock_item_supplier_id: string;
  value: string;
}

export interface StockItemMinimumTable extends Row {
  stock_item_id: string;
  quantity: QuantityColumn;
}

export interface SupplierOrderTable extends Row {
  /** party-web-library's `party` row, named by id only. */
  supplier_party_id: string;
  number: string;
}

/** A table holding nothing but the supplier order it marks (a fact). */
export interface SupplierOrderMark extends Row {
  supplier_order_id: string;
}

export interface SupplierOrderReferenceTable extends SupplierOrderMark {
  value: string;
}

export interface SupplierOrderExpectedTable extends SupplierOrderMark {
  date: DayColumn;
}

export interface SupplierOrderLineTable extends Row {
  supplier_order_id: string;
  stock_item_id: string;
  quantity: QuantityColumn;
  unit_cost_amount: AmountColumn;
}

export interface SupplierOrderLineArrivedTable extends Row {
  supplier_order_line_id: string;
  quantity: QuantityColumn;
  storage_location_id: string;
}

export interface StockMovementTable extends Row {
  stock_item_id: string;
  /** Signed: more stock (an arrival, a count up, a transfer's amount) or less (a use, a count down). */
  quantity: QuantityColumn;
}

/** A table holding nothing but the movement it marks (its kind). */
export interface StockMovementMark extends Row {
  stock_movement_id: string;
}

export interface StockMovementArrivalTable extends StockMovementMark {
  supplier_order_line_arrived_id: string;
}

export interface StockMovementTransferTable extends StockMovementMark {
  from_location_id: string;
  to_location_id: string;
}

export interface StockMovementAdjustmentTable extends StockMovementMark {
  reason_text: string;
}

export interface StockMovementLocationTable extends StockMovementMark {
  storage_location_id: string;
}

export interface StockReservationTable extends Row {
  stock_item_id: string;
  quantity: QuantityColumn;
}

export interface StockReservationReleasedTable extends Row {
  stock_reservation_id: string;
}

/** The `stock_level` view: stock on hand per item and location, the sum of the movements (never stored). */
export interface StockLevelView {
  stock_item_id: string;
  storage_location_id: string;
  quantity: string;
}

/** The stock tables, as Kysely sees them (the schema first in the search path). */
export interface StockDatabase {
  warehouse: WarehouseTable;
  warehouse_address: WarehouseAddressTable;
  storage_location: StorageLocationTable;
  storage_location_label: StorageLocationLabelTable;
  stock_item: StockItemTable;
  stock_item_unit_meter: StockItemMark;
  stock_item_unit_square_meter: StockItemMark;
  stock_item_unit_piece: StockItemMark;
  stock_item_unit_kilogram: StockItemMark;
  stock_item_supplier: StockItemSupplierTable;
  stock_item_supplier_reference: StockItemSupplierReferenceTable;
  stock_item_minimum: StockItemMinimumTable;
  supplier_order: SupplierOrderTable;
  supplier_order_reference: SupplierOrderReferenceTable;
  supplier_order_expected: SupplierOrderExpectedTable;
  supplier_order_placed: SupplierOrderMark;
  supplier_order_canceled: SupplierOrderMark;
  supplier_order_line: SupplierOrderLineTable;
  supplier_order_line_arrived: SupplierOrderLineArrivedTable;
  stock_movement: StockMovementTable;
  stock_movement_arrival: StockMovementArrivalTable;
  stock_movement_use: StockMovementMark;
  stock_movement_transfer: StockMovementTransferTable;
  stock_movement_adjustment: StockMovementAdjustmentTable;
  stock_movement_location: StockMovementLocationTable;
  stock_reservation: StockReservationTable;
  stock_reservation_released: StockReservationReleasedTable;
  stock_level: StockLevelView;
}
