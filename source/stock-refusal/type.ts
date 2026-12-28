/**
 * Why a stock function refused (a reason key; words for it come from `STOCK_WORDS` or the application):
 *
 * - `warehouse-missing`, `storage-location-missing`, `stock-item-missing`, `supplier-order-missing`,
 *   `supplier-order-line-missing`, `stock-reservation-missing`: no such thing;
 * - `identifier-invalid`, `code-invalid`, `name-invalid`, `sku-invalid`, `reference-invalid`, `quantity-invalid`,
 *   `amount-invalid`, `date-invalid`, `reason-invalid`, `number-invalid`, `lines-invalid`, `unit-invalid`: a value that
 *   isn't one;
 * - `identifier-taken`, `code-taken`, `sku-taken`, `number-taken`: another has it;
 * - `warehouse-in-use`, `storage-location-in-use`, `stock-item-in-use`: stock history names it, so it stays;
 * - `supplier-order-not-draft`: its lines change only before it is placed;
 * - `supplier-order-not-placed`: nothing arrives for a draft;
 * - `supplier-order-closed`: it is canceled, or everything arrived;
 * - `supplier-order-arrived`: something of it arrived, so it can't be canceled;
 * - `arrival-too-much`: more than the line still waits for;
 * - `stock-short`: less is there than taken or moved;
 * - `adjustment-none`: the count is what there already is;
 * - `transfer-same-location`: a move to where it already is;
 * - `stock-reservation-released`: already used or freed.
 */
export type StockRefusalReason =
  | "warehouse-missing"
  | "storage-location-missing"
  | "stock-item-missing"
  | "supplier-order-missing"
  | "supplier-order-line-missing"
  | "stock-reservation-missing"
  | "identifier-invalid"
  | "code-invalid"
  | "name-invalid"
  | "sku-invalid"
  | "reference-invalid"
  | "quantity-invalid"
  | "amount-invalid"
  | "date-invalid"
  | "reason-invalid"
  | "number-invalid"
  | "lines-invalid"
  | "unit-invalid"
  | "identifier-taken"
  | "code-taken"
  | "sku-taken"
  | "number-taken"
  | "warehouse-in-use"
  | "storage-location-in-use"
  | "stock-item-in-use"
  | "supplier-order-not-draft"
  | "supplier-order-not-placed"
  | "supplier-order-closed"
  | "supplier-order-arrived"
  | "arrival-too-much"
  | "stock-short"
  | "adjustment-none"
  | "transfer-same-location"
  | "stock-reservation-released";
