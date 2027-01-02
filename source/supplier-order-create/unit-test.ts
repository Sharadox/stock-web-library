import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { recordArrival } from "@sharadox/stock-web-library/arrival-record";
import { createStockItem } from "@sharadox/stock-web-library/stock-item-create";
import { readStockItem } from "@sharadox/stock-web-library/stock-item-read";
import { cancelSupplierOrder } from "@sharadox/stock-web-library/supplier-order-cancel";
import { createSupplierOrder } from "@sharadox/stock-web-library/supplier-order-create";
import { readSupplierOrderLines } from "@sharadox/stock-web-library/supplier-order-line-read";
import { listSupplierOrders } from "@sharadox/stock-web-library/supplier-order-list";
import { placeSupplierOrder } from "@sharadox/stock-web-library/supplier-order-place";
import { readSupplierOrder } from "@sharadox/stock-web-library/supplier-order-read";
import { readSupplierOrders } from "@sharadox/stock-web-library/supplier-order-select";
import { updateSupplierOrder } from "@sharadox/stock-web-library/supplier-order-update";
import { writeLines } from "@sharadox/stock-web-library/supplier-order-write";
import { createWarehouse } from "@sharadox/stock-web-library/warehouse-create";
import { readWarehouse } from "@sharadox/stock-web-library/warehouse-read";
import { createTestStockDatabase } from "@sharadox/stock-web-library/test-stock-database";
import type { StockOptions } from "@sharadox/stock-web-library/stock/type";
import type { TestStockDatabase } from "@sharadox/stock-web-library/test-stock-database/type";

let memory: TestStockDatabase;
let shelf: string;
let linen: string;
let foam: string;
beforeAll(async () => {
  memory = await createTestStockDatabase();
  const warehouseId = await createWarehouse(memory.database, { identifier: "workshop", locations: ["F-03"] });
  shelf = (await readWarehouse(memory.database, warehouseId))!.locations[0]!.id;
  linen = (await createStockItem(memory.database, { name: "Linen", sku: "LIN", unit: "meter" }, { currency: "EUR" }))
    .id;
  foam = (await createStockItem(memory.database, { name: "Foam", sku: "FOA", unit: "piece" }, { currency: "EUR" })).id;
});
afterAll(() => memory.close());

const SUPPLIER = "0190f0b8-0000-7000-8000-0000000000b1";
const OTHER = "0190f0b8-0000-7000-8000-0000000000b2";
const MISSING = "0190f0b8-0000-7000-8000-0000000000ff";
const options: StockOptions = { currency: "EUR", now: () => new Date("2027-03-01T10:00:00Z") };

test("creates drafts numbered per year, with lines, a reference, an expected day and a total", async () => {
  const onEvent = vi.fn(async () => {});
  const order = await createSupplierOrder(
    memory.database,
    {
      supplierPartyId: SUPPLIER,
      reference: "ENC-5521",
      expectedOn: "2027-03-15",
      lines: [
        { stockItemId: linen, quantity: 12.5, unitCostAmount: 1999 },
        { stockItemId: foam, quantity: 2, unitCostAmount: 850 },
      ],
    },
    { ...options, onEvent },
  );
  expect(order).toMatchObject({
    number: "PO-2027-0001",
    supplierPartyId: SUPPLIER,
    state: "draft",
    reference: "ENC-5521",
    expectedOn: "2027-03-15",
    placedAt: null,
    canceledAt: null,
    total: { amount: 26688, currency: "EUR" },
  });
  expect(order.lines.map(({ stockItemId, quantity, state }) => [stockItemId, quantity, state])).toEqual([
    [linen, 12.5, "pending"],
    [foam, 2, "pending"],
  ]);
  expect(onEvent).toHaveBeenCalledWith(expect.objectContaining({ name: "supplier-order-created" }), expect.anything());
  const placed = await createSupplierOrder(
    memory.database,
    { supplierPartyId: OTHER, lines: [{ stockItemId: foam, quantity: 1, unitCostAmount: 0 }], place: true },
    { ...options, supplierOrderNumberPrefix: "ENC-", onEvent },
  );
  expect(placed).toMatchObject({ number: "ENC-2027-0001", state: "placed", reference: null, expectedOn: null });
  expect(onEvent).toHaveBeenLastCalledWith(
    expect.objectContaining({ name: "supplier-order-placed" }),
    expect.anything(),
  );
  // Without a clock of its own it numbers by today's year: today is pinned to a past year no other order uses, so the test
  // doesn't depend on the day it runs (it broke on 2027-01-02, when the real year became the fixed clock's).
  vi.useFakeTimers({ now: new Date("2020-06-01T10:00:00Z"), toFake: ["Date"] });
  const second = await createSupplierOrder(
    memory.database,
    { supplierPartyId: SUPPLIER, lines: [{ stockItemId: foam, quantity: 1, unitCostAmount: 1 }] },
    { currency: "EUR" },
  ).finally(() => vi.useRealTimers());
  expect(second.number).toBe("PO-2020-0001");
  const third = await createSupplierOrder(
    memory.database,
    { supplierPartyId: SUPPLIER, lines: [{ stockItemId: foam, quantity: 1, unitCostAmount: 1 }] },
    options,
  );
  expect(third.number).toBe("PO-2027-0002");
  const own = await createSupplierOrder(
    memory.database,
    { supplierPartyId: SUPPLIER, number: "SUP-77", lines: [{ stockItemId: foam, quantity: 1, unitCostAmount: 1 }] },
    options,
  );
  expect(own.number).toBe("SUP-77");
});

test("refuses numbers, lines and details that aren't right", async () => {
  const lines = [{ stockItemId: foam, quantity: 1, unitCostAmount: 1 }];
  const create = (input: Partial<Parameters<typeof createSupplierOrder>[1]>) =>
    createSupplierOrder(memory.database, { supplierPartyId: SUPPLIER, lines, ...input }, options);
  await expect(create({ number: "sup 1" })).rejects.toThrow("number-invalid");
  await expect(create({ number: "SUP-77" })).rejects.toThrow("number-taken");
  await expect(create({ lines: [] })).rejects.toThrow("lines-invalid");
  await expect(create({ lines: [{ ...lines[0]!, quantity: -1 }] })).rejects.toThrow("quantity-invalid");
  await expect(create({ lines: [{ ...lines[0]!, unitCostAmount: 0.5 }] })).rejects.toThrow("amount-invalid");
  await expect(create({ lines: [{ ...lines[0]!, stockItemId: MISSING }] })).rejects.toThrow("stock-item-missing");
  await expect(create({ reference: " x" })).rejects.toThrow("reference-invalid");
  await expect(create({ expectedOn: "2027-02-30" })).rejects.toThrow("date-invalid");
  await expect(create({ expectedOn: "next week" })).rejects.toThrow("date-invalid");
});

test("changes a draft's lines and details, places it, and then changes only its details", async () => {
  const order = await createSupplierOrder(
    memory.database,
    { supplierPartyId: SUPPLIER, reference: "A", lines: [{ stockItemId: foam, quantity: 1, unitCostAmount: 100 }] },
    options,
  );
  const onEvent = vi.fn(async () => {});
  const changed = await updateSupplierOrder(
    memory.database,
    {
      supplierOrderId: order.id,
      reference: "B",
      expectedOn: "2027-04-01",
      lines: [{ stockItemId: linen, quantity: 3, unitCostAmount: 1000 }],
    },
    { ...options, onEvent },
  );
  expect(changed).toMatchObject({ reference: "B", expectedOn: "2027-04-01", total: { amount: 3000 } });
  expect(changed.lines).toHaveLength(1);
  expect(onEvent).toHaveBeenCalledWith(expect.objectContaining({ name: "supplier-order-updated" }), expect.anything());
  await updateSupplierOrder(
    memory.database,
    { supplierOrderId: order.id, reference: "C", expectedOn: "2027-04-02" },
    options,
  );
  const placed = await placeSupplierOrder(memory.database, order.id, { ...options, onEvent });
  expect(placed.state).toBe("placed");
  expect(placed.placedAt).toBeInstanceOf(Date);
  await expect(placeSupplierOrder(memory.database, order.id, options)).rejects.toThrow("supplier-order-not-draft");
  await expect(
    updateSupplierOrder(
      memory.database,
      { supplierOrderId: order.id, lines: [{ stockItemId: foam, quantity: 1, unitCostAmount: 1 }] },
      options,
    ),
  ).rejects.toThrow("supplier-order-not-draft");
  const cleared = await updateSupplierOrder(
    memory.database,
    { supplierOrderId: order.id, reference: null, expectedOn: null },
    options,
  );
  expect(cleared).toMatchObject({ reference: null, expectedOn: null, state: "placed" });
  await expect(updateSupplierOrder(memory.database, { supplierOrderId: MISSING }, options)).rejects.toThrow(
    "supplier-order-missing",
  );
  await expect(placeSupplierOrder(memory.database, MISSING, options)).rejects.toThrow("supplier-order-missing");
});

test("records arrivals line by line into a location, until the order has arrived", async () => {
  const order = await createSupplierOrder(
    memory.database,
    {
      supplierPartyId: SUPPLIER,
      lines: [
        { stockItemId: linen, quantity: 10, unitCostAmount: 1000 },
        { stockItemId: foam, quantity: 2, unitCostAmount: 500 },
      ],
      place: true,
    },
    options,
  );
  const [linenLine, foamLine] = order.lines;
  const onEvent = vi.fn(async () => {});
  const arrive = (supplierOrderLineId: string, quantity: number, storageLocationId = shelf) =>
    recordArrival(memory.database, { supplierOrderLineId, quantity, storageLocationId }, { ...options, onEvent });
  const first = await arrive(linenLine!.id, 4);
  expect(first.supplierOrder.state).toBe("partly-arrived");
  expect(first.supplierOrder.lines[0]).toMatchObject({ arrivedQuantity: 4, state: "partly-arrived" });
  expect(first.movement).toMatchObject({
    kind: "arrival",
    quantity: 4,
    storageLocationId: shelf,
    supplierOrderLineId: linenLine!.id,
  });
  await expect(arrive(linenLine!.id, 6.5)).rejects.toThrow("arrival-too-much");
  await expect(cancelSupplierOrder(memory.database, order.id, options)).rejects.toThrow("supplier-order-arrived");
  await arrive(linenLine!.id, 6);
  const last = await arrive(foamLine!.id, 2);
  expect(last.supplierOrder.state).toBe("arrived");
  expect(onEvent).toHaveBeenCalledTimes(3);
  expect((await readStockItem(memory.database, linen, options))!.level.onHand).toBe(10);
  await expect(arrive(foamLine!.id, 1)).rejects.toThrow("supplier-order-closed");
  await expect(cancelSupplierOrder(memory.database, order.id, options)).rejects.toThrow("supplier-order-arrived");
  await expect(
    updateSupplierOrder(memory.database, { supplierOrderId: order.id, reference: "Z" }, options),
  ).rejects.toThrow("supplier-order-closed");
  const [summary] = await readSupplierOrderLines(memory.database, [linenLine!.id, MISSING], options);
  expect(summary).toMatchObject({
    number: order.number,
    orderState: "arrived",
    state: "arrived",
    supplierPartyId: SUPPLIER,
  });
  expect(summary!.arrivals.map(({ quantity, storageLocationId }) => [quantity, storageLocationId])).toEqual([
    [4, shelf],
    [6, shelf],
  ]);
  expect(await readSupplierOrderLines(memory.database, [MISSING], options)).toEqual([]);
  expect(await readSupplierOrderLines(memory.database, [], options)).toEqual([]);
  await expect(
    memory.database
      .transaction()
      .execute((transaction) =>
        writeLines(transaction, order.id, [{ stockItemId: foam, quantity: 1, unitCostAmount: 1 }]),
      ),
  ).rejects.toThrow();
});

test("refuses arrivals for drafts, canceled orders, missing lines and locations; cancels what nothing arrived for", async () => {
  const draft = await createSupplierOrder(
    memory.database,
    {
      supplierPartyId: OTHER,
      expectedOn: "2027-05-01",
      lines: [{ stockItemId: foam, quantity: 1, unitCostAmount: 1 }],
    },
    options,
  );
  const lineId = draft.lines[0]!.id;
  const arrive = (supplierOrderLineId: string, storageLocationId = shelf, quantity = 1) =>
    recordArrival(memory.database, { supplierOrderLineId, quantity, storageLocationId }, options);
  await expect(arrive(lineId)).rejects.toThrow("supplier-order-not-placed");
  await expect(arrive(MISSING)).rejects.toThrow("supplier-order-line-missing");
  await expect(arrive(lineId, shelf, 0)).rejects.toThrow("quantity-invalid");
  await placeSupplierOrder(memory.database, draft.id, options);
  await expect(arrive(lineId, MISSING)).rejects.toThrow("storage-location-missing");
  const [summary] = await readSupplierOrderLines(memory.database, [lineId], options);
  expect(summary).toMatchObject({ orderState: "placed", state: "pending", expectedOn: "2027-05-01", arrivals: [] });
  const onEvent = vi.fn(async () => {});
  const canceled = await cancelSupplierOrder(memory.database, draft.id, { ...options, onEvent });
  expect(canceled.state).toBe("canceled");
  expect(canceled.canceledAt).toBeInstanceOf(Date);
  expect(onEvent).toHaveBeenCalledWith(expect.objectContaining({ name: "supplier-order-canceled" }), expect.anything());
  await expect(arrive(lineId)).rejects.toThrow("supplier-order-closed");
  await expect(cancelSupplierOrder(memory.database, draft.id, options)).rejects.toThrow("supplier-order-closed");
  await expect(placeSupplierOrder(memory.database, draft.id, options)).rejects.toThrow("supplier-order-closed");
  await expect(cancelSupplierOrder(memory.database, MISSING, options)).rejects.toThrow("supplier-order-missing");
});

test("lists orders newest first, by state, supplier or stock item, a page at a time", async () => {
  const all = await listSupplierOrders(memory.database, {}, options);
  expect(all.items[0]!.state).toBe("canceled");
  const arriving = await listSupplierOrders(memory.database, { states: ["placed", "partly-arrived"] }, options);
  expect(arriving.items.every(({ state }) => state === "placed")).toBe(true);
  expect(arriving.items.length).toBeGreaterThan(0);
  expect(await listSupplierOrders(memory.database, { states: [] }, options)).toEqual({ items: [], nextCursor: null });
  expect((await listSupplierOrders(memory.database, { supplierPartyId: OTHER }, options)).items).toHaveLength(2);
  const withLinen = await listSupplierOrders(memory.database, { stockItemId: linen }, options);
  expect(withLinen.items.every(({ lines }) => lines.some(({ stockItemId }) => stockItemId === linen))).toBe(true);
  const first = await listSupplierOrders(memory.database, { limit: 2 }, options);
  const next = await listSupplierOrders(memory.database, { limit: 2, cursor: first.nextCursor }, options);
  expect(next.items[0]!.id).not.toBe(first.items[0]!.id);
  expect(await readSupplierOrder(memory.database, MISSING, options)).toBeNull();
  expect(await readSupplierOrders(memory.database, [], options)).toEqual([]);
});
