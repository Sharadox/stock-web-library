import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { adjustStock } from "@sharadox/stock-web-library/stock-adjust";
import { createStockItem } from "@sharadox/stock-web-library/stock-item-create";
import { readStockItem } from "@sharadox/stock-web-library/stock-item-read";
import { listStockMovements } from "@sharadox/stock-web-library/stock-movement-list";
import { createStockReservation } from "@sharadox/stock-web-library/stock-reservation-create";
import { listStockReservations, readReservation } from "@sharadox/stock-web-library/stock-reservation-list";
import { releaseStockReservation } from "@sharadox/stock-web-library/stock-reservation-release";
import { transferStock } from "@sharadox/stock-web-library/stock-transfer";
import { consumeStock } from "@sharadox/stock-web-library/stock-consume";
import { readStorageLocation } from "@sharadox/stock-web-library/storage-location-read";
import { createWarehouse } from "@sharadox/stock-web-library/warehouse-create";
import { listWarehouses } from "@sharadox/stock-web-library/warehouse-list";
import { deleteWarehouse } from "@sharadox/stock-web-library/warehouse-delete";
import { deleteStorageLocation } from "@sharadox/stock-web-library/storage-location-delete";
import { createTestStockDatabase } from "@sharadox/stock-web-library/test-stock-database";
import type { StockOptions } from "@sharadox/stock-web-library/stock/type";
import type { TestStockDatabase } from "@sharadox/stock-web-library/test-stock-database/type";

let memory: TestStockDatabase;
let workshop: string[];
let store: string;
let linen: string;
beforeAll(async () => {
  memory = await createTestStockDatabase();
  await createWarehouse(memory.database, { identifier: "workshop", locations: ["F-01", "F-02"] });
  await createWarehouse(memory.database, { identifier: "store", locations: ["S-01"] });
  const [storeWarehouse, workshopWarehouse] = await listWarehouses(memory.database);
  workshop = workshopWarehouse!.locations.map(({ id }) => id);
  store = storeWarehouse!.locations[0]!.id;
  linen = (await createStockItem(memory.database, { name: "Linen", sku: "LIN", unit: "meter" }, { currency: "EUR" }))
    .id;
});
afterAll(() => memory.close());

const MISSING = "0190f0b8-0000-7000-8000-0000000000ff";
const level = async () => (await readStockItem(memory.database, linen, { currency: "EUR" }))!.level;

test("counts, uses and moves stock between locations, each a movement told to the application", async () => {
  const onEvent = vi.fn<NonNullable<StockOptions["onEvent"]>>(async () => {});
  const counted = await adjustStock(
    memory.database,
    { stockItemId: linen, storageLocationId: workshop[0]!, counted: 10, reason: "First count." },
    { onEvent },
  );
  expect(counted).toMatchObject({
    kind: "adjustment",
    quantity: 10,
    storageLocationId: workshop[0],
    reason: "First count.",
  });
  const used = await consumeStock(
    memory.database,
    { stockItemId: linen, storageLocationId: workshop[0]!, quantity: 2.5 },
    { onEvent },
  );
  expect(used).toMatchObject({ kind: "use", quantity: -2.5, storageLocationId: workshop[0], fromLocationId: null });
  const moved = await transferStock(
    memory.database,
    { stockItemId: linen, fromLocationId: workshop[0]!, toLocationId: store, quantity: 3 },
    { onEvent },
  );
  expect(moved).toMatchObject({
    kind: "transfer",
    quantity: 3,
    storageLocationId: null,
    fromLocationId: workshop[0],
    toLocationId: store,
  });
  expect(onEvent.mock.calls.map(([event]) => event.name)).toEqual([
    "stock-adjusted",
    "stock-used",
    "stock-transferred",
  ]);
  expect(
    (await level()).places.map(({ warehouseIdentifier, code, quantity }) => [warehouseIdentifier, code, quantity]),
  ).toEqual([
    ["store", "S-01", 3],
    ["workshop", "F-01", 4.5],
  ]);
  const recount = await adjustStock(memory.database, {
    stockItemId: linen,
    storageLocationId: workshop[0]!,
    counted: 4,
    reason: "Recount.",
  });
  expect(recount.quantity).toBe(-0.5);
  await adjustStock(memory.database, { stockItemId: linen, storageLocationId: store, counted: 0, reason: "Gone." });
  expect((await level()).onHand).toBe(4);
  await consumeStock(memory.database, { stockItemId: linen, storageLocationId: workshop[0]!, quantity: 1 });
  await transferStock(memory.database, {
    stockItemId: linen,
    fromLocationId: workshop[0]!,
    toLocationId: store,
    quantity: 1,
  });
});

test("refuses what isn't there, the same location, a count of what there is, and wrong values", async () => {
  const use = (quantity: number, storageLocationId = workshop[0]!, stockItemId = linen) =>
    consumeStock(memory.database, { stockItemId, storageLocationId, quantity });
  await expect(use(100)).rejects.toThrow("stock-short");
  await expect(use(0)).rejects.toThrow("quantity-invalid");
  await expect(use(1, MISSING)).rejects.toThrow("storage-location-missing");
  await expect(use(1, workshop[0]!, MISSING)).rejects.toThrow("stock-item-missing");
  const transfer = (fromLocationId: string, toLocationId: string, quantity = 1) =>
    transferStock(memory.database, { stockItemId: linen, fromLocationId, toLocationId, quantity });
  await expect(transfer(store, store)).rejects.toThrow("transfer-same-location");
  await expect(transfer(workshop[1]!, store)).rejects.toThrow("stock-short");
  await expect(transfer(workshop[0]!, MISSING)).rejects.toThrow("storage-location-missing");
  await expect(transfer(workshop[0]!, store, -1)).rejects.toThrow("quantity-invalid");
  const adjust = (counted: number, reason = "Counted.") =>
    adjustStock(memory.database, { stockItemId: linen, storageLocationId: store, counted, reason });
  await expect(adjust(1)).rejects.toThrow("adjustment-none");
  await expect(adjust(-1)).rejects.toThrow("quantity-invalid");
  await expect(adjust(2, "")).rejects.toThrow("reason-invalid");
  await expect(adjust(2, "x".repeat(2001))).rejects.toThrow("reason-invalid");
});

test("lists the history newest first, of an item or a location, transfers included, a page at a time", async () => {
  const all = await listStockMovements(memory.database);
  expect(all.items.map(({ kind }) => kind)).toEqual([
    "transfer",
    "use",
    "adjustment",
    "adjustment",
    "transfer",
    "use",
    "adjustment",
  ]);
  expect(
    (await listStockMovements(memory.database, { storageLocationId: store })).items.map(({ kind }) => kind),
  ).toEqual(["transfer", "adjustment", "transfer"]);
  const first = await listStockMovements(memory.database, { stockItemId: linen, limit: 5 });
  const second = await listStockMovements(memory.database, { stockItemId: linen, limit: 5, cursor: first.nextCursor });
  expect(second.items).toHaveLength(2);
  expect(second.nextCursor).toBeNull();
});

test("keeps locations and warehouses that stock history names", async () => {
  await expect(deleteStorageLocation(memory.database, store)).rejects.toThrow("storage-location-in-use");
  const [storeWarehouse] = await listWarehouses(memory.database);
  await expect(deleteWarehouse(memory.database, storeWarehouse!.id)).rejects.toThrow("warehouse-in-use");
  expect(await listWarehouses(memory.database, { warehouseIds: [] })).toEqual([]);
});

test("shows what is at a location", async () => {
  const shelf = await readStorageLocation(memory.database, { storageLocationId: store });
  expect(shelf!.items).toEqual([{ stockItemId: linen, name: "Linen", sku: "LIN", unit: "meter", quantity: 1 }]);
});

test("sets stock aside and frees it, the free stock following", async () => {
  const onEvent = vi.fn<NonNullable<StockOptions["onEvent"]>>(async () => {});
  const reservation = await createStockReservation(memory.database, { stockItemId: linen, quantity: 5 }, { onEvent });
  expect(reservation).toMatchObject({ stockItemId: linen, quantity: 5, released: false });
  expect(await level()).toMatchObject({ onHand: 3, reserved: 5, free: -2 });
  expect(await listStockReservations(memory.database, { stockItemId: linen })).toHaveLength(1);
  const released = await releaseStockReservation(memory.database, reservation.id, { onEvent });
  expect(released.released).toBe(true);
  expect(await level()).toMatchObject({ reserved: 0, free: 3 });
  expect(await listStockReservations(memory.database, { stockItemId: linen })).toEqual([]);
  expect(
    await listStockReservations(memory.database, { stockReservationIds: [reservation.id], released: true }),
  ).toHaveLength(1);
  expect(await listStockReservations(memory.database, { stockReservationIds: [] })).toEqual([]);
  expect(onEvent.mock.calls.map(([event]) => event.name)).toEqual(["stock-reserved", "stock-reservation-released"]);
  await expect(releaseStockReservation(memory.database, reservation.id)).rejects.toThrow("stock-reservation-released");
  await expect(releaseStockReservation(memory.database, MISSING)).rejects.toThrow("stock-reservation-missing");
  await expect(createStockReservation(memory.database, { stockItemId: MISSING, quantity: 1 })).rejects.toThrow(
    "stock-item-missing",
  );
  await expect(createStockReservation(memory.database, { stockItemId: linen, quantity: 0 })).rejects.toThrow(
    "quantity-invalid",
  );
  expect(await readReservation(memory.database, MISSING)).toBeNull();
});
