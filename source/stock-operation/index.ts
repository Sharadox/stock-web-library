import { z } from "zod";
import { isCursor } from "@sharadox/interface-web-library/page";
import { recordArrival } from "@sharadox/stock-web-library/arrival-record";
import {
  LINE_MAXIMUM,
  REASON_MAXIMUM_LENGTH,
  REFERENCE_MAXIMUM_LENGTH,
  SKU_MAXIMUM_LENGTH,
  STOCK_ITEM_NAME_MAXIMUM_LENGTH,
  STOCK_MOVEMENT_KINDS,
  STOCK_UNITS,
  SUPPLIER_ORDER_LINE_STATES,
  SUPPLIER_ORDER_STATES,
} from "@sharadox/stock-web-library/stock";
import { adjustStock } from "@sharadox/stock-web-library/stock-adjust";
import { createStockItem } from "@sharadox/stock-web-library/stock-item-create";
import { deleteStockItem } from "@sharadox/stock-web-library/stock-item-delete";
import { listStockItems } from "@sharadox/stock-web-library/stock-item-list";
import { readStockItem } from "@sharadox/stock-web-library/stock-item-read";
import { updateStockItem } from "@sharadox/stock-web-library/stock-item-update";
import { readStockLevels } from "@sharadox/stock-web-library/stock-level-read";
import { listStockMovements } from "@sharadox/stock-web-library/stock-movement-list";
import { StockRefusal } from "@sharadox/stock-web-library/stock-refusal";
import { createStockReservation } from "@sharadox/stock-web-library/stock-reservation-create";
import { listStockReservations } from "@sharadox/stock-web-library/stock-reservation-list";
import { releaseStockReservation } from "@sharadox/stock-web-library/stock-reservation-release";
import { transferStock } from "@sharadox/stock-web-library/stock-transfer";
import { consumeStock } from "@sharadox/stock-web-library/stock-consume";
import { createStorageLocation } from "@sharadox/stock-web-library/storage-location-create";
import { deleteStorageLocation } from "@sharadox/stock-web-library/storage-location-delete";
import { createStorageLocationLabel } from "@sharadox/stock-web-library/storage-location-label";
import { listStorageLocations } from "@sharadox/stock-web-library/storage-location-list";
import { readStorageLocation } from "@sharadox/stock-web-library/storage-location-read";
import { selectStorageLocations, toStorageLocation } from "@sharadox/stock-web-library/storage-location-select";
import { updateStorageLocation } from "@sharadox/stock-web-library/storage-location-update";
import { cancelSupplierOrder } from "@sharadox/stock-web-library/supplier-order-cancel";
import { createSupplierOrder } from "@sharadox/stock-web-library/supplier-order-create";
import { readSupplierOrderLines } from "@sharadox/stock-web-library/supplier-order-line-read";
import { listSupplierOrders } from "@sharadox/stock-web-library/supplier-order-list";
import { placeSupplierOrder } from "@sharadox/stock-web-library/supplier-order-place";
import { readSupplierOrder } from "@sharadox/stock-web-library/supplier-order-read";
import { updateSupplierOrder } from "@sharadox/stock-web-library/supplier-order-update";
import { createWarehouse } from "@sharadox/stock-web-library/warehouse-create";
import { deleteWarehouse } from "@sharadox/stock-web-library/warehouse-delete";
import { listWarehouses } from "@sharadox/stock-web-library/warehouse-list";
import { readWarehouse } from "@sharadox/stock-web-library/warehouse-read";
import { updateWarehouse } from "@sharadox/stock-web-library/warehouse-update";
import type { StockOperation, StockOperationOptions } from "@sharadox/stock-web-library/stock-operation/type";

const id = z.uuid();
const ids = z.array(id).max(100);
const day = z.iso.date();
/** A quantity as a number; the functions check its decimals and size. */
const quantity = z.number();
const amount = z.number().int();
const money = z.object({ amount: z.number().int(), currency: z.string() });
const page = { cursor: z.string().refine(isCursor).nullish(), limit: z.number().int().min(1).max(100).optional() };
const pageOf = <Item extends z.ZodType>(item: Item) =>
  z.object({ items: z.array(item), nextCursor: z.string().nullable() });
const unit = z.enum(STOCK_UNITS);

const place = z.object({
  storageLocationId: id,
  warehouseId: id,
  warehouseIdentifier: z.string(),
  code: z.string(),
  quantity: z.number(),
});
const level = z.object({ onHand: z.number(), reserved: z.number(), free: z.number(), places: z.array(place) });
const supplierInput = z.object({
  supplierPartyId: id,
  reference: z
    .string()
    .max(REFERENCE_MAXIMUM_LENGTH * 2)
    .nullable()
    .optional(),
  unitCostAmount: amount,
});
const stockItem = z.object({
  id,
  name: z.string(),
  sku: z.string(),
  unit,
  minimum: z.number().nullable(),
  suppliers: z.array(z.object({ supplierPartyId: id, reference: z.string().nullable(), unitCost: money })),
  level,
});
const stockItemInput = {
  name: z.string().max(STOCK_ITEM_NAME_MAXIMUM_LENGTH * 2),
  sku: z.string().max(SKU_MAXIMUM_LENGTH * 2),
  unit,
  minimum: z.number().nullable(),
  suppliers: z.array(supplierInput).max(LINE_MAXIMUM),
};
const location = z.object({
  id,
  warehouseId: id,
  warehouseIdentifier: z.string(),
  code: z.string(),
  position: z.number().int(),
  labelCode: z.string(),
});
const locationStock = location.extend({
  items: z.array(z.object({ stockItemId: id, name: z.string(), sku: z.string(), unit, quantity: z.number() })),
});
const warehouse = z.object({ id, identifier: z.string(), addressId: id.nullable(), locations: z.array(location) });
const label = z.object({
  storageLocationId: id,
  labelCode: z.string(),
  address: z.string(),
  code: z.string(),
  warehouseIdentifier: z.string(),
  svg: z.string(),
});
const movement = z.object({
  id,
  stockItemId: id,
  kind: z.enum(STOCK_MOVEMENT_KINDS),
  quantity: z.number(),
  storageLocationId: id.nullable(),
  fromLocationId: id.nullable(),
  toLocationId: id.nullable(),
  reason: z.string().nullable(),
  supplierOrderLineId: id.nullable(),
  createdAt: z.date(),
  createdBy: id.nullable(),
});
const reservation = z.object({ id, stockItemId: id, quantity: z.number(), released: z.boolean(), createdAt: z.date() });
const line = z.object({
  id,
  supplierOrderId: id,
  stockItemId: id,
  quantity: z.number(),
  unitCost: money,
  arrivedQuantity: z.number(),
  state: z.enum(SUPPLIER_ORDER_LINE_STATES),
  arrivals: z.array(z.object({ id, quantity: z.number(), storageLocationId: id, arrivedAt: z.date() })),
});
const orderState = z.enum(SUPPLIER_ORDER_STATES);
const order = z.object({
  id,
  number: z.string(),
  supplierPartyId: id,
  state: orderState,
  reference: z.string().nullable(),
  expectedOn: day.nullable(),
  createdAt: z.date(),
  placedAt: z.date().nullable(),
  canceledAt: z.date().nullable(),
  lines: z.array(line),
  total: money,
});
const lineInput = z.object({ stockItemId: id, quantity, unitCostAmount: amount });
const lines = z.array(lineInput).max(LINE_MAXIMUM);
const reference = z.string().max(REFERENCE_MAXIMUM_LENGTH * 2);
const identifier = z.string().max(64);
const code = z.string().max(40);

/** Declares one operation, keeping its input and output types. */
const operation = <Input extends z.ZodType, Output extends z.ZodType>(declared: StockOperation<Input, Output>) =>
  declared;

/** Something read by id, or the refusal that it is missing. */
const found = <Thing>(thing: Thing | null, missing: ConstructorParameters<typeof StockRefusal>[0]): Thing => {
  if (thing === null) throw new StockRefusal(missing);
  return thing;
};

/**
 * The stock operations, each declared once for an application's operation registry (its API routes, server actions,
 * OpenAPI and `llms.txt`): `stock-item-*` (list, read, create, update, delete, level-read), `stock-movement-*`
 * (create: a use, a transfer or a count; list), `stock-reservation-*` (list, create, release), `warehouse-*` and
 * `storage-location-*` (list, read, create, update, delete, label-read), and `supplier-order-*` (list, read, create,
 * update, place, cancel, arrival-record, line-list). Each names the way of the Action it needs; the application
 * decides which Action (`stock`, or `supplier-order` for `supplier-order-*`), checks it, parses the input with
 * `input`, and answers a `StockRefusal` as a refusal (`{ "refused": reason }`). `options` are the currency, the clock,
 * the events and the labels' address (see `StockOperationOptions`).
 *
 * @example
 * const operations = createStockOperations({ currency: "EUR", labelAddress: (code) => `https://platform.example.com/s/${code}` });
 * const arrive = operations["supplier-order-arrival-record"];
 * const answer = await arrive.run(database, arrive.input.parse(body));
 */
export function createStockOperations(options: StockOperationOptions) {
  const { currency, labelAddress } = options;
  return {
    "stock-item-list": operation({
      name: "stock-item-list",
      way: "read",
      description:
        "Lists the stock catalogue by name, a page at a time, each item with its stock: on hand, reserved, free and where (warehouse and location code). Optionally only items whose name or SKU holds every word searched, or whose free stock is under their minimum (to reorder).",
      input: z.object({ search: z.string().max(200).optional(), belowMinimum: z.boolean().optional(), ...page }),
      output: pageOf(stockItem),
      run: (database, input) => listStockItems(database, input, { currency }),
    }),
    "stock-item-read": operation({
      name: "stock-item-read",
      way: "read",
      description: "Reads one stock item with its unit, minimum, suppliers' prices and stock by location.",
      input: z.object({ stockItemId: id }),
      output: stockItem,
      run: async (database, { stockItemId }) =>
        found(await readStockItem(database, stockItemId, { currency }), "stock-item-missing"),
    }),
    "stock-item-create": operation({
      name: "stock-item-create",
      way: "create",
      description:
        "Adds a stock item (a fabric, a foam, a rail) to the catalogue: its name, a unique SKU, its unit (meter, square-meter, piece or kilogram), and optionally a minimum and suppliers' prices (unit costs in cents).",
      input: z.object({
        ...stockItemInput,
        minimum: stockItemInput.minimum.optional(),
        suppliers: stockItemInput.suppliers.optional(),
      }),
      output: stockItem,
      run: (database, input) => createStockItem(database, input, { currency }),
    }),
    "stock-item-update": operation({
      name: "stock-item-update",
      way: "write",
      description:
        "Changes a stock item's name, SKU, unit (only while nothing was ordered, moved or reserved), minimum (null removes it) or suppliers' prices (as a whole).",
      input: z.object({ stockItemId: id, ...z.object(stockItemInput).partial().shape }),
      output: stockItem,
      run: (database, input) => updateStockItem(database, input, { currency }),
    }),
    "stock-item-delete": operation({
      name: "stock-item-delete",
      way: "delete",
      description:
        "Deletes a stock item from the catalogue; refused once an order, a movement or a reservation names it.",
      input: z.object({ stockItemId: id }),
      output: z.null(),
      run: async (database, { stockItemId }) => {
        await deleteStockItem(database, stockItemId);
        return null;
      },
    }),
    "stock-item-level-read": operation({
      name: "stock-item-level-read",
      way: "read",
      description:
        "Reads the stock of up to 100 stock items at once: on hand, reserved, free and where each is (warehouse and location code), by stock item id.",
      input: z.object({ stockItemIds: ids }),
      output: z.object({ levels: z.record(z.string(), level) }),
      run: async (database, { stockItemIds }) => ({ levels: await readStockLevels(database, stockItemIds) }),
    }),
    "stock-movement-create": operation({
      name: "stock-movement-create",
      way: "write",
      description:
        "Records a change of stock: a use (stock taken from a location for work), a transfer (moved between two locations) or an adjustment (a count by hand: the quantity really there, with the reason). Refused when less is there than taken or moved.",
      input: z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("use"), stockItemId: id, storageLocationId: id, quantity }),
        z.object({ kind: z.literal("transfer"), stockItemId: id, fromLocationId: id, toLocationId: id, quantity }),
        z.object({
          kind: z.literal("adjustment"),
          stockItemId: id,
          storageLocationId: id,
          counted: quantity,
          reason: z.string().max(REASON_MAXIMUM_LENGTH * 2),
        }),
      ]),
      output: movement,
      run: (database, { kind, ...input }) => {
        if (kind === "use") return consumeStock(database, input as Parameters<typeof consumeStock>[1], options);
        if (kind === "transfer") return transferStock(database, input as Parameters<typeof transferStock>[1], options);
        return adjustStock(database, input as Parameters<typeof adjustStock>[1], options);
      },
    }),
    "stock-movement-list": operation({
      name: "stock-movement-list",
      way: "read",
      description:
        "Lists the stock history newest first, a page at a time: every movement, or those of a stock item, at a location (transfers from or to it included), or both.",
      input: z.object({ stockItemId: id.optional(), storageLocationId: id.optional(), ...page }),
      output: pageOf(movement),
      run: (database, input) => listStockMovements(database, input),
    }),
    "stock-reservation-list": operation({
      name: "stock-reservation-list",
      way: "read",
      description:
        "Lists a stock item's reservations (stock set aside), or those given by id, oldest first: the open ones, and the released ones too when asked.",
      input: z.object({
        stockItemId: id.optional(),
        stockReservationIds: ids.optional(),
        released: z.boolean().optional(),
      }),
      output: z.object({ items: z.array(reservation) }),
      run: async (database, input) => ({ items: await listStockReservations(database, input) }),
    }),
    "stock-reservation-create": operation({
      name: "stock-reservation-create",
      way: "write",
      description:
        "Sets some of a stock item aside (for a job's item) until it is used or freed; more than is free may be set aside, and the free stock then shows what is missing.",
      input: z.object({ stockItemId: id, quantity }),
      output: reservation,
      run: (database, input) => createStockReservation(database, input, options),
    }),
    "stock-reservation-release": operation({
      name: "stock-reservation-release",
      way: "write",
      description: "Ends a reservation: its stock was used or is free again.",
      input: z.object({ stockReservationId: id }),
      output: reservation,
      run: (database, { stockReservationId }) => releaseStockReservation(database, stockReservationId, options),
    }),
    "warehouse-list": operation({
      name: "warehouse-list",
      way: "read",
      description: "Lists the warehouses by identifier, each with its address and its storage locations in order.",
      input: z.object({}),
      output: z.object({ items: z.array(warehouse) }),
      run: async (database) => ({ items: await listWarehouses(database) }),
    }),
    "warehouse-read": operation({
      name: "warehouse-read",
      way: "read",
      description: "Reads one warehouse with its address and storage locations.",
      input: z.object({ warehouseId: id }),
      output: warehouse,
      run: async (database, { warehouseId }) => found(await readWarehouse(database, warehouseId), "warehouse-missing"),
    }),
    "warehouse-create": operation({
      name: "warehouse-create",
      way: "create",
      description:
        "Creates a warehouse with a kebab-case identifier (its words come from the configuration), optionally an address and storage locations by code (A-03), each given a QR label.",
      input: z.object({ identifier, addressId: id.optional(), locations: z.array(code).max(LINE_MAXIMUM).optional() }),
      output: warehouse,
      run: async (database, input) => (await readWarehouse(database, await createWarehouse(database, input)))!,
    }),
    "warehouse-update": operation({
      name: "warehouse-update",
      way: "write",
      description: "Renames a warehouse, or sets its address (null removes it).",
      input: z.object({ warehouseId: id, identifier: identifier.optional(), addressId: id.nullable().optional() }),
      output: warehouse,
      run: async (database, input) => {
        await updateWarehouse(database, input);
        return (await readWarehouse(database, input.warehouseId))!;
      },
    }),
    "warehouse-delete": operation({
      name: "warehouse-delete",
      way: "delete",
      description: "Deletes a warehouse and its storage locations; refused once stock history names one of them.",
      input: z.object({ warehouseId: id }),
      output: z.null(),
      run: async (database, { warehouseId }) => {
        await deleteWarehouse(database, warehouseId);
        return null;
      },
    }),
    "warehouse-label-read": operation({
      name: "warehouse-label-read",
      way: "read",
      description:
        "Reads the QR labels of every storage location of a warehouse (each label's code, the address it opens, and the QR code as SVG), to print.",
      input: z.object({ warehouseId: id }),
      output: z.object({ items: z.array(label) }),
      run: async (database, { warehouseId }) => ({
        items: found(await readWarehouse(database, warehouseId), "warehouse-missing").locations.map((one) =>
          createStorageLocationLabel(one, labelAddress),
        ),
      }),
    }),
    "storage-location-list": operation({
      name: "storage-location-list",
      way: "read",
      description: "Lists the storage locations of every warehouse, or of one, in order.",
      input: z.object({ warehouseId: id.optional() }),
      output: z.object({ items: z.array(location) }),
      run: async (database, input) => ({ items: await listStorageLocations(database, input) }),
    }),
    "storage-location-read": operation({
      name: "storage-location-read",
      way: "read",
      description:
        "Reads one storage location, by its id or by its label's code (what a scanned QR label gives), with every stock item there and how much.",
      input: z.union([z.object({ storageLocationId: id }), z.object({ labelCode: z.string().max(20) })]),
      output: locationStock,
      run: async (database, input) => found(await readStorageLocation(database, input), "storage-location-missing"),
    }),
    "storage-location-create": operation({
      name: "storage-location-create",
      way: "create",
      description:
        "Adds a storage location (a shelf, a bay) to a warehouse with its code (capitals and digits joined by hyphens: A-03), after the others unless a position is given; it gets its QR label.",
      input: z.object({ warehouseId: id, code, position: z.number().int().optional() }),
      output: location,
      run: (database, input) => createStorageLocation(database, input),
    }),
    "storage-location-update": operation({
      name: "storage-location-update",
      way: "write",
      description: "Changes a storage location's code or position; its label stays.",
      input: z.object({ storageLocationId: id, code: code.optional(), position: z.number().int().optional() }),
      output: location,
      run: async (database, input) => {
        await updateStorageLocation(database, input);
        return toStorageLocation(
          await selectStorageLocations(database)
            .where("storage_location.id", "=", input.storageLocationId)
            .executeTakeFirstOrThrow(),
        );
      },
    }),
    "storage-location-delete": operation({
      name: "storage-location-delete",
      way: "delete",
      description: "Deletes a storage location and its label; refused once stock history names it.",
      input: z.object({ storageLocationId: id }),
      output: z.null(),
      run: async (database, { storageLocationId }) => {
        await deleteStorageLocation(database, storageLocationId);
        return null;
      },
    }),
    "storage-location-label-read": operation({
      name: "storage-location-label-read",
      way: "read",
      description:
        "Reads a storage location's QR label: its code, the address it opens, and the QR code as SVG, to print.",
      input: z.object({ storageLocationId: id }),
      output: label,
      run: async (database, input) =>
        createStorageLocationLabel(
          found(await readStorageLocation(database, input), "storage-location-missing"),
          labelAddress,
        ),
    }),
    "supplier-order-list": operation({
      name: "supplier-order-list",
      way: "read",
      description:
        "Lists supplier orders newest first, a page at a time, with their lines, arrivals and totals: optionally only some states (placed and partly-arrived: what is on its way), one supplier, or those with a stock item.",
      input: z.object({
        states: z.array(orderState).max(5).optional(),
        supplierPartyId: id.optional(),
        stockItemId: id.optional(),
        ...page,
      }),
      output: pageOf(order),
      run: (database, input) => listSupplierOrders(database, input, { currency }),
    }),
    "supplier-order-read": operation({
      name: "supplier-order-read",
      way: "read",
      description: "Reads one supplier order with its state, lines, what of each arrived and where, and its total.",
      input: z.object({ supplierOrderId: id }),
      output: order,
      run: async (database, { supplierOrderId }) =>
        found(await readSupplierOrder(database, supplierOrderId, { currency }), "supplier-order-missing"),
    }),
    "supplier-order-line-list": operation({
      name: "supplier-order-line-list",
      way: "read",
      description:
        "Reads up to 100 supplier order lines by id, each with its order's number, supplier, state and expected day, and what arrived where: whether a material bought for a task has arrived.",
      input: z.object({ supplierOrderLineIds: ids }),
      output: z.object({
        items: z.array(
          line.extend({ number: z.string(), supplierPartyId: id, orderState, expectedOn: day.nullable() }),
        ),
      }),
      run: async (database, { supplierOrderLineIds }) => ({
        items: await readSupplierOrderLines(database, supplierOrderLineIds, { currency }),
      }),
    }),
    "supplier-order-create": operation({
      name: "supplier-order-create",
      way: "create",
      description:
        "Creates a supplier order as a draft with its lines (stock item, quantity, unit cost in cents), numbered PO-<year>-<n> unless a number is given, with the supplier's reference and the expected day when known; place: true places it at once.",
      input: z.object({
        supplierPartyId: id,
        number: z.string().max(40).optional(),
        reference: reference.optional(),
        expectedOn: day.optional(),
        lines,
        place: z.boolean().optional(),
      }),
      output: order,
      run: (database, input) => createSupplierOrder(database, input, options),
    }),
    "supplier-order-update": operation({
      name: "supplier-order-update",
      way: "write",
      description:
        "Changes a supplier order: its lines (as a whole, only while a draft), the supplier's reference or the expected day (null removes either), until it is canceled or has fully arrived.",
      input: z.object({
        supplierOrderId: id,
        reference: reference.nullable().optional(),
        expectedOn: day.nullable().optional(),
        lines: lines.optional(),
      }),
      output: order,
      run: (database, input) => updateSupplierOrder(database, input, options),
    }),
    "supplier-order-place": operation({
      name: "supplier-order-place",
      way: "write",
      description:
        "Places a draft supplier order (sent to the supplier): its lines are fixed, and arrivals can be recorded.",
      input: z.object({ supplierOrderId: id }),
      output: order,
      run: (database, { supplierOrderId }) => placeSupplierOrder(database, supplierOrderId, options),
    }),
    "supplier-order-cancel": operation({
      name: "supplier-order-cancel",
      way: "write",
      description: "Cancels a draft or placed supplier order; refused once anything of it has arrived.",
      input: z.object({ supplierOrderId: id }),
      output: order,
      run: (database, { supplierOrderId }) => cancelSupplierOrder(database, supplierOrderId, options),
    }),
    "supplier-order-arrival-record": operation({
      name: "supplier-order-arrival-record",
      way: "write",
      description:
        "Records what of a placed order's line arrived and the storage location it was put in (scanned or chosen): the stock grows there. Partial arrivals add up; refused beyond what the line still waits for.",
      input: z.object({ supplierOrderLineId: id, quantity, storageLocationId: id }),
      output: z.object({ supplierOrder: order, movement }),
      run: (database, input) => recordArrival(database, input, options),
    }),
  };
}
