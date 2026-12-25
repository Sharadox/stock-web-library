# @sharadox/stock-web-library

Stock for web applications: a catalogue of stock items with their suppliers' prices and minimums, warehouses and their
storage locations (each with a QR label), supplier orders and what arrives of them, stock movements (arrivals, uses,
transfers, adjustments) and reservations; where each thing is, for whoever needs it; and the screens, labels on A4
sheets included.

- **Generic:** nothing names a company. Warehouses have kebab-case identifiers the application translates; units are
  meters, square meters, pieces and kilograms; costs are in the currency the application gives.
- **The Database rules:** Postgres tables built with `@sharadox/database-web-library`'s helpers: UUIDv7 ids, the audit
  columns on every table, one table per type (`stock_item_unit_meter`…, `stock_movement_arrival`…), presence tables
  for facts (`supplier_order_placed`, `supplier_order_canceled`, `stock_item_minimum`, `stock_reservation_released`),
  triggers refusing impossible states, and the `stock_level` view.
- **History is kept:** a movement is never changed or deleted; stock on hand is the sum of the movements, so it is
  never stored apart from them. A warehouse, a location or an item named by history stays.
- **No other domain library:** a warehouse's address is party-web-library's `address` row and a supplier is its
  `party` row, named by id only (`STOCK_OUTSIDE_REFERENCES`); the application composing both adds the foreign keys.
  Every change calls the injected `onEvent` in its own transaction (refresh a feed, tell someone), so this library
  depends on no notification library.
- **Agent-first:** every action is a declared operation (`createStockOperations`) with zod schemas.
- **Screens:** Items, Warehouses and Locations, Supplier Orders with Record Arrival (scan the location's QR label with
  the phone), a location's page with Move Here, where an item is, and label sheets, in English and Portuguese, made of
  `@sharadox/interface-web-library`'s pieces and `@sharadox/qr-code-web-library`'s QR codes.

## Install

```sh
pnpm add @sharadox/stock-web-library
pnpm add -D @electric-sql/pglite   # for createTestStockDatabase in tests
```

The screens need React 19 and Next.js 16 (client components); everything else runs on the server with Kysely.

## Configuration

Where the tables go and what they reference is given to `migrateStock`:

| Option       | Default                       | Meaning                                                       |
| ------------ | ----------------------------- | ------------------------------------------------------------- |
| `schema`     | `platform`                    | The schema of the tables (made when missing)                  |
| `actorTable` | `account.application_account` | Whoever acts, which the audit columns `created_by`… reference |

Give the same options every time: the migrations are checksummed and recorded in `<schema>.stock_migration`. Who acts
is the transaction setting `<schema>.actor` (account-web-library's `asActor` sets it); unset means a system job. The
functions run with the schema first in the connection's search path (`createDatabase({ schema: "platform" })`).

The functions that write take `StockOptions`:

```ts
const options: StockOptions = {
  currency: "EUR", // what costs are in
  now: () => new Date(), // the clock: the year in a new order's number (inject one in tests)
  supplierOrderNumberPrefix: "PO-", // PO-2027-0001
  onEvent: async (event, transaction) => {
    // "arrival-recorded", "stock-used", "stock-reserved"…: refresh the feed, tell the buyer…
  },
};
```

`createStockOperations` takes the same, and `labelAddress(labelCode)`: the address a label's QR code holds
(`https://platform.example.com/s/7K3M9QXZ`).

## Example

```ts
import { migrateStock } from "@sharadox/stock-web-library/stock-migrate";
import { createWarehouse } from "@sharadox/stock-web-library/warehouse-create";
import { createStockItem } from "@sharadox/stock-web-library/stock-item-create";
import { createSupplierOrder } from "@sharadox/stock-web-library/supplier-order-create";
import { recordArrival } from "@sharadox/stock-web-library/arrival-record";
import { consumeStock } from "@sharadox/stock-web-library/stock-consume";
import { readStockItem } from "@sharadox/stock-web-library/stock-item-read";

await migrateStock(database); // a deploy step

const workshop = await createWarehouse(database, { identifier: "workshop", locations: ["F-01", "F-02", "F-03"] });
const linen = await createStockItem(
  database,
  { name: "Linen, Natural", sku: "LIN-NAT", unit: "meter", minimum: 20 },
  options,
);

// Buy 50 m, then put the 30 m that arrived on shelf F-03 (its label scanned with the phone).
const order = await createSupplierOrder(
  database,
  { supplierPartyId, lines: [{ stockItemId: linen.id, quantity: 50, unitCostAmount: 1250 }], place: true },
  options,
);
await recordArrival(
  database,
  { supplierOrderLineId: order.lines[0]!.id, quantity: 30, storageLocationId: f03 },
  options,
);

// The workshop cuts 4.5 m for a job.
await consumeStock(database, { stockItemId: linen.id, storageLocationId: f03, quantity: 4.5 }, options);
const { level } = (await readStockItem(database, linen.id, options))!; // onHand 25.5, places [{ code: "F-03", … }]
```

## States

A supplier order is `draft` (its lines change) → `placed` (`placeSupplierOrder`, with at least one line) →
`partly-arrived` → `arrived` as arrivals add up to each line's quantity; or `canceled`, from draft or placed, while
nothing has arrived. A line is `pending`, `partly-arrived` or `arrived`. An arrival is never more than the line still
waits for. A reservation holds stock for a job until released; free stock is on hand minus reserved.

## Tables

All in the schema given, each with `id` (UUIDv7) and `created_at`, `created_by`, `last_updated_at`, `last_updated_by`.

| Table                                                           | Columns                                                                                                                                         | Rule                                                              |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `warehouse`                                                     | `identifier` (kebab-case, unique on `lower`)                                                                                                    | Its words come from the application                               |
| `warehouse_address`                                             | `warehouse_id` (unique), `address_id`                                                                                                           | `address_id` keyed by the application (`RESTRICT`)                |
| `storage_location`                                              | `warehouse_id`, `code` (`A-03`, capitals, unique per warehouse), `position`                                                                     | Kept while history names it                                       |
| `storage_location_label`                                        | `storage_location_id` (unique), `code` (8 Crockford base32, unique)                                                                             | What the QR label's address ends with                             |
| `stock_item`                                                    | `name` (1–200), `sku` (1–64, unique on `lower`)                                                                                                 | Exactly one unit table (checked at commit)                        |
| `stock_item_unit_meter`, `_square_meter`, `_piece`, `_kilogram` | `stock_item_id` (unique)                                                                                                                        | The unit; fixed once history names the item                       |
| `stock_item_supplier`                                           | `stock_item_id`, `supplier_party_id`, `unit_cost_amount`                                                                                        | One per supplier; `supplier_party_id` keyed by the application    |
| `stock_item_supplier_reference`                                 | `stock_item_supplier_id` (unique), `value` (1–100)                                                                                              | The supplier's own reference, when it has one                     |
| `stock_item_minimum`                                            | `stock_item_id` (unique), `quantity`                                                                                                            | Under it, the item shows as one to order again                    |
| `supplier_order`                                                | `supplier_party_id`, `number` (`PO-2027-0001`, unique)                                                                                          | Numbered by the library, per year                                 |
| `supplier_order_reference`, `supplier_order_expected`           | `supplier_order_id` (unique), `value` / `date`                                                                                                  | The supplier's reference, the day it is expected                  |
| `supplier_order_placed`, `supplier_order_canceled`              | `supplier_order_id` (unique)                                                                                                                    | Placed needs lines; canceled only while nothing arrived           |
| `supplier_order_line`                                           | `supplier_order_id`, `stock_item_id`, `quantity`, `unit_cost_amount`                                                                            | Changes only while a draft                                        |
| `supplier_order_line_arrived`                                   | `supplier_order_line_id`, `quantity`, `storage_location_id`                                                                                     | Only for placed orders, within the line's quantity; never changed |
| `stock_movement`                                                | `stock_item_id`, `quantity` (`numeric(12,3)`, signed)                                                                                           | Exactly one kind table (checked at commit); never changed         |
| `stock_movement_arrival`, `_use`, `_transfer`, `_adjustment`    | `stock_movement_id` (unique); arrival `supplier_order_line_arrived_id`, transfer `from_location_id`, `to_location_id`, adjustment `reason_text` | The kind                                                          |
| `stock_movement_location`                                       | `stock_movement_id` (unique), `storage_location_id` **RESTRICT**                                                                                | Where a use, an arrival or an adjustment happened                 |
| `stock_reservation`, `stock_reservation_released`               | `stock_item_id`, `quantity`; `stock_reservation_id` (unique)                                                                                    | Held until released                                               |

The view `stock_level` (`stock_item_id`, `storage_location_id`, `quantity`) sums the movements per item and location,
a transfer counting minus where it left and plus where it went.

## API

Each export has its own entry point (`@sharadox/stock-web-library/<name>`). Functions take a `Kysely<StockDatabase>`
and throw `StockRefusal` (with a `reason`) when they refuse; anything else thrown is a crash. Each runs in the
caller's transaction when given one. Quantities are numbers with up to three decimals; amounts are integer cents,
read back as `Money` (`@sharadox/money-web-library`).

### Database

- **`stock-migration`** `createStockMigrations(options?)` → `Migration[]` (`0001-stock`; `0002-author-delete`: a
  deleted Application Account's records lose their author, while a placed order's lines and the history still never
  change; `0003-supplier-reference`: a supplier's reference for an item moves to its presence table,
  `stock_item_supplier_reference`, as it is optional); `STOCK_MIGRATION_TABLE` (`stock_migration`);
  `STOCK_TABLES`; `STOCK_OUTSIDE_REFERENCES` (`warehouse_address.address_id` → `address`,
  `stock_item_supplier.supplier_party_id` and `supplier_order.supplier_party_id` → `party`, each `RESTRICT`). Type
  `StockMigrationOptions`.
- **`stock-migrate`** `migrateStock(database, options?)` → names applied (schema made when missing, behind a lock).
- **`stock-database`** (types) `StockDatabase` and each table's row type.
- **`test-stock-database`** `createTestStockDatabase()` → `{ database, createActor, close }`: PGlite in memory,
  migrated, with a stand-in `account.application_account`.

### Words and refusals

- **`stock`** `STOCK_UNITS`, `SUPPLIER_ORDER_STATES`, `SUPPLIER_ORDER_LINE_STATES`, `STOCK_MOVEMENT_KINDS`,
  `STOCK_ITEM_NAME_MAXIMUM_LENGTH` (200), `SKU_MAXIMUM_LENGTH` (64), `REFERENCE_MAXIMUM_LENGTH` (100),
  `REASON_MAXIMUM_LENGTH` (2,000), `QUANTITY_MAXIMUM`, `LINE_MAXIMUM` (200); types `StockUnit`, `StockItem`,
  `StockItemSupplier`, `StockLevel`, `StockPlace`, `Warehouse`, `StorageLocation`, `StorageLocationStock`,
  `SupplierOrder`, `SupplierOrderLine`, `SupplierOrderArrival`, `SupplierOrderState`, `SupplierOrderLineState`,
  `StockMovement`, `StockMovementKind`, `StockReservation`, `StockEvent`, `StockOptions`.
- **`stock-refusal`** `StockRefusal` (`reason`), `isStockRefusal(error)`. Reasons: `warehouse-missing`,
  `storage-location-missing`, `stock-item-missing`, `supplier-order-missing`, `supplier-order-line-missing`,
  `stock-reservation-missing`, `identifier-invalid`, `code-invalid`, `name-invalid`, `sku-invalid`,
  `reference-invalid`, `quantity-invalid`, `amount-invalid`, `date-invalid`, `reason-invalid`, `number-invalid`,
  `lines-invalid`, `unit-invalid`, `identifier-taken`, `code-taken`, `sku-taken`, `number-taken`, `warehouse-in-use`,
  `storage-location-in-use`, `stock-item-in-use`, `supplier-order-not-draft`, `supplier-order-not-placed`,
  `supplier-order-closed`, `supplier-order-arrived`, `arrival-too-much`, `stock-short`, `adjustment-none`,
  `transfer-same-location`, `stock-reservation-released`.
- **`stock-words`** `STOCK_WORDS` (English and Portuguese), `say(text, locale)`, `explainStockRefusal(refusal,
locale)`, `formatQuantity(quantity, unit, locale)` (`12,5 m`, `3 pieces`), `unitSuffix(unit)`,
  `orderStateWords`, `lineStateWords`, `numberLocale`, and the interface pieces' words (`tableWords`, `numberWords`,
  `scannerWords`). Types `StockLocale` (`en`, `pt`), `StockText`.
- **`quantity-check`** `checkQuantity(quantity, { signed? })`, `checkAmount(amount)`, `readQuantity(text)`.
- **`label-code-create`** `createLabelCode(fill?)` → 8 Crockford base32 characters; `LABEL_CODE`.

### Warehouses and locations

- **`warehouse-create`** `createWarehouse(database, { identifier, addressId?, locations? })` → id.
- **`warehouse-update`** `updateWarehouse(database, { warehouseId, identifier?, addressId? })` (`null` removes the
  address).
- **`warehouse-delete`** `deleteWarehouse(database, warehouseId)` (refuses `warehouse-in-use`).
- **`warehouse-list`** `listWarehouses(database, { warehouseIds? })`; **`warehouse-read`** `readWarehouse(database,
warehouseId)` → `Warehouse` with its locations, or `null`.
- **`storage-location-create`** `createStorageLocation(database, { warehouseId, code, position?, createLabelCode? })`
  → `StorageLocation` (its label made, a taken label code tried again).
- **`storage-location-update`** `updateStorageLocation(database, { storageLocationId, code?, position? })`.
- **`storage-location-delete`** `deleteStorageLocation(database, storageLocationId)` (refuses
  `storage-location-in-use`).
- **`storage-location-list`** `listStorageLocations(database, { warehouseId? })`.
- **`storage-location-read`** `readStorageLocation(database, { storageLocationId } | { labelCode })` →
  `StorageLocationStock` (the location and what is there), or `null`: the page a label opens.
- **`storage-location-label`** `createStorageLocationLabel(location, labelAddress)` → `{ storageLocationId,
labelCode, address, code, warehouseIdentifier, svg }` (the QR code as SVG, from qr-code-web-library).

### Stock items and levels

- **`stock-item-create`** `createStockItem(database, { name, sku, unit, minimum?, suppliers? }, { currency })` →
  `StockItem`; suppliers are `{ supplierPartyId, reference?, unitCostAmount }` (an empty reference, null or none means
  the supplier gives none, read back as `reference: null`).
- **`stock-item-update`** `updateStockItem(database, { stockItemId, name?, sku?, unit?, minimum?, suppliers? },
{ currency })` (a unit change is refused with `stock-item-in-use` once history names the item).
- **`stock-item-delete`** `deleteStockItem(database, stockItemId)` (refuses `stock-item-in-use`).
- **`stock-item-read`** `readStockItem(database, stockItemId, { currency })`; **`stock-item-list`**
  `listStockItems(database, { search?, belowMinimum?, cursor?, limit? }, { currency })` → `Page<StockItem>`, by name.
- **`stock-level-read`** `readStockLevels(database, stockItemIds)` → `{ [id]: { onHand, reserved, free, places } }`:
  where each thing is.

### Movements and reservations

- **`stock-consume`** `consumeStock(database, { stockItemId, storageLocationId, quantity }, options?)` → movement
  (refuses `stock-short`).
- **`stock-transfer`** `transferStock(database, { stockItemId, fromStorageLocationId, toStorageLocationId, quantity },
options?)` (refuses `stock-short`, `transfer-same-location`).
- **`stock-adjust`** `adjustStock(database, { stockItemId, storageLocationId, counted, reason }, options?)`: what was
  counted, written as the difference (refuses `adjustment-none`).
- **`stock-movement-list`** `listStockMovements(database, { stockItemId?, storageLocationId?, cursor?, limit? })` →
  `Page<StockMovement>`, newest first.
- **`stock-reservation-create`** `createStockReservation(database, { stockItemId, quantity }, options?)`;
  **`stock-reservation-release`** `releaseStockReservation(database, stockReservationId, options?)`;
  **`stock-reservation-list`** `listStockReservations(database, { stockItemId?, stockReservationIds?, released? })`,
  `readReservation(database, id)`.

### Supplier orders

- **`supplier-order-create`** `createSupplierOrder(database, { supplierPartyId, lines, reference?, expectedOn?, number?,
place? }, options)` → `SupplierOrder` (numbered `<prefix><year>-<nnnn>` unless given; refuses `number-taken`).
- **`supplier-order-update`** `updateSupplierOrder(database, { supplierOrderId, lines?, reference?, expectedOn? },
options)` (lines only while a draft).
- **`supplier-order-place`** `placeSupplierOrder(database, supplierOrderId, options)`; **`supplier-order-cancel`**
  `cancelSupplierOrder(database, supplierOrderId, options)`.
- **`supplier-order-read`** `readSupplierOrder(database, supplierOrderId, { currency })`; **`supplier-order-list`**
  `listSupplierOrders(database, { states?, supplierPartyId?, stockItemId?, cursor?, limit? }, { currency })`;
  **`supplier-order-line-read`** `readSupplierOrderLines(database, lineIds, { currency })`.
- **`arrival-record`** `recordArrival(database, { supplierOrderLineId, quantity, storageLocationId }, options)` →
  `{ supplierOrder, movement }` (refuses `supplier-order-not-placed`, `supplier-order-closed`, `arrival-too-much`).

### Operations

- **`stock-operation`** `createStockOperations(options)` → `StockOperation[]`, each `{ name, way, description, input,
output, run }` with zod: `stock-item-list`, `-read`, `-create`, `-update`, `-delete`, `-level-read`;
  `stock-movement-create` (a use, transfer or adjustment), `stock-movement-list`; `stock-reservation-list`,
  `-create`, `-release`; `warehouse-list`, `-read`, `-create`, `-update`, `-delete`, `-label-read`;
  `storage-location-list`, `-read`, `-create`, `-update`, `-delete`, `-label-read`; `supplier-order-list`, `-read`,
  `-line-list`, `-create`, `-update`, `-place`, `-cancel`, `-arrival-record`. Types `StockOperation`,
  `StockOperationOptions` (`StockOptions` and `labelAddress`).

### Screens

Client components; each action prop returns the interface's `ScreenAnswer` (`null` when done, `{ reason }` when
refused), shown at once, with a loader until it answers, taken back if refused, and a notification either way. A
form (Add, Edit, Move Here, Record Arrival) stays open while the server answers, its button showing the loader: done,
it closes; refused, it stays as typed, the refusal shown on the field it is about. They need the interface's
`ToastProvider` above them.

- **`stock-item-section`** `StockItemSection({ locale, items, warehouseName?, locationHref?, suppliers?, currency?,
onCreate, onUpdate, onDelete?, hideTitle? })`: the Items table (cards on phones) with on hand, reserved, free (Below Minimum), and
  where; Add Item, Edit, Delete. `items` may be a promise (skeleton rows until it resolves). With `suppliers`
  (`{ id, name }`), Add and Edit also set who the item is bought from: Supplier (or No Supplier), the Supplier's
  Reference and the Unit Cost (`currency`, `EUR` unless told), the one chosen becoming its first supplier, its others
  kept; the values then carry `suppliers` as `stock-item-create` and `-update` take them (a supplier chosen without a
  Unit Cost says so under the field, and Save waits for it). An added item shows at once and is known by its SKU, so
  the page's own row takes over from it as soon as the items are read again (never shown twice); one whose SKU is
  already listed still goes to the server, whose refusal (`sku-taken`) shows on SKU and as a notification.
  **`stock-item-form`**
  `StockItemForm` (`pending?`, `refusal?`: shown on its field) and `stockItemRefusalField(reason)` (types
  `StockItemValues`, `StockItemSupplierValues`, `SupplierChoice`, `StockItemField`).
- **`warehouse-section`** `WarehouseSection({ locale, warehouses, warehouseName?, labelHref?, locationHref?,
onCreateWarehouse, onDeleteWarehouse?, onCreateLocation, onDeleteLocation?, hideTitle? })`: Add Warehouse in the
  section heading's row, then a **`warehouse-card`** `WarehouseCard` per warehouse, closed at first (its name, how many
  locations, Show Locations, Print Labels, a More menu with Delete), opening to a search and a compact table of its
  locations (code, label, a row's More menu with Delete), and Add Location. An identifier
  or a code already listed is never shown twice, yet still goes to the server, whose refusal shows on its field and as
  a notification.
- The Items start by name, A to Z (the sort select shows it). Each section is an interface `Section` with its Add
  (Add Item, Add Warehouse, New Supplier Order) in its heading's row; `hideTitle` (all three): no heading of its own,
  under a page section whose heading already names it, the Add going to that heading's row (interface
  `SectionAction`).
- **`supplier-order-section`** `SupplierOrderSection({ locale, orders, supplierName, stockItems, locations,
warehouseName?, suppliers?, currency?, onCreate?, onUpdate?, onPlace, onCancel, onRecordArrival, hideTitle? })`: tabs by state
  (Drafts, Arriving, Arrived, Canceled), a **`supplier-order-card`** `SupplierOrderCard` per order with Edit (a draft,
  with `onUpdate`), Place Order, Record Arrival and Cancel Order. With `onCreate` and `suppliers`, New Supplier Order
  first: the **`supplier-order-form`** `SupplierOrderForm` (a supplier, the supplier's reference, lines of a stock
  item, a quantity and a unit cost, the supplier's known price coming in by itself; Save as Draft or Place Order),
  the new order shown at once with a loader (`onCreate({ supplierPartyId, reference?, lines, place })`), gone if
  refused; Edit changes a draft's lines and reference the same way (`onUpdate({ supplierOrderId, reference, lines
})`). `stockItems` may carry each item's `suppliers` (their prices). `SupplierOrderForm` takes `pending?` and
  `refusal?` (a `reference-invalid` shows on the reference); `SupplierOrderCard`'s `onRecordArrival` may answer (a
  promise of `ScreenAnswer`), keeping its form open until it does.
- **`arrival-form`** `ArrivalForm({ locale, lines, stockItems, locations, warehouseName?, onSubmit, onCancel, pending?,
error? })`:
  which line, how much (what it still waits for unless changed), and where, chosen or scanned from the location's QR
  label (`QrCodeScanner`, or the code typed).
- **`storage-location-card`** `StorageLocationCard({ locale, location, stockItems?, warehouseName?, onTransfer?,
children? })`: a location's page (what is there, Move Here); the application's own pieces go in as children.
- **`stock-place-list`** `StockPlaceList({ locale, places, unit, warehouseName?, locationHref? })`: where an item is
  ("Workshop · F-03 · 12.5 m"), for the stock list, a job's materials, anyone who needs it.
- **`label-sheet`** `LabelSheet({ locale, labels, title? })`, `LABELS_PER_SHEET` (24): QR labels on A4 sheets of 3 × 8
  (70 × 37 mm), each `{ key, address, title, subtitle?, code? }`, with Print. Generic: storage locations' labels, or
  any other things' (a job's items).

The screens' look follows the interface's custom properties (`InterfaceTheme`).

## Agents

Every action above is an operation from `createStockOperations`, so an agent with the application's machine
credentials does everything a person does on the screens. See `llms.txt`.

## License

Sharadox Open Source License (Licença de Código Aberto Sharadox): see `LICENSE.md`.
