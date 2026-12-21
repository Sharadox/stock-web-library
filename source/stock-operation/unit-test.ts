import { afterAll, beforeAll, expect, test } from "vitest";
import { createStockOperations } from "@sharadox/stock-web-library/stock-operation";
import { createTestStockDatabase } from "@sharadox/stock-web-library/test-stock-database";
import type { TestStockDatabase } from "@sharadox/stock-web-library/test-stock-database/type";

let memory: TestStockDatabase;
beforeAll(async () => {
  memory = await createTestStockDatabase();
});
afterAll(() => memory.close());

const operations = createStockOperations({
  currency: "EUR",
  now: () => new Date("2027-03-01T10:00:00Z"),
  labelAddress: (code) => `https://platform.example.com/s/${code}`,
});
type Name = keyof typeof operations;
const SUPPLIER = "0190f0b8-0000-7000-8000-0000000000b1";
const MISSING = "0190f0b8-0000-7000-8000-0000000000ff";

/** Calls an operation as an agent would: the body parsed by its input, the answer checked by its output. */
async function call(name: Name, body: unknown) {
  const declared = operations[name] as unknown as {
    input: { parse: (value: unknown) => unknown };
    output: { parse: (value: unknown) => unknown };
    run: (database: unknown, input: unknown) => Promise<unknown>;
  };
  return declared.output.parse(await declared.run(memory.database, declared.input.parse(body))) as never;
}

test("declares every operation once, named <object>-<verb>, with a way and a description", () => {
  for (const [key, declared] of Object.entries(operations)) {
    expect(declared.name).toBe(key);
    expect(["create", "read", "write", "delete"]).toContain(declared.way);
    expect(declared.description.length).toBeGreaterThan(20);
  }
  expect(Object.keys(operations)).toHaveLength(31);
});

test("runs the whole flow as an agent: warehouse, catalogue, order, arrival, use, move, count, reserve", async () => {
  const workshop: { id: string; locations: { id: string; labelCode: string }[] } = await call("warehouse-create", {
    identifier: "workshop",
    locations: ["F-01", "F-02"],
  });
  const [first, second] = workshop.locations;
  expect(((await call("warehouse-list", {})) as { items: unknown[] }).items).toHaveLength(1);
  expect(await call("warehouse-read", { warehouseId: workshop.id })).toMatchObject({ identifier: "workshop" });
  expect(
    await call("warehouse-update", { warehouseId: workshop.id, identifier: "atelier", addressId: SUPPLIER }),
  ).toMatchObject({
    identifier: "atelier",
    addressId: SUPPLIER,
  });
  const labels: { items: { address: string; svg: string }[] } = await call("warehouse-label-read", {
    warehouseId: workshop.id,
  });
  expect(labels.items[0]!.address).toBe(`https://platform.example.com/s/${first!.labelCode}`);
  expect(labels.items[0]!.svg).toContain("<svg");
  const third: { id: string } = await call("storage-location-create", { warehouseId: workshop.id, code: "F-03" });
  expect(await call("storage-location-update", { storageLocationId: third.id, code: "F-09" })).toMatchObject({
    code: "F-09",
  });
  expect(await call("storage-location-label-read", { storageLocationId: third.id })).toMatchObject({ code: "F-09" });
  expect(
    ((await call("storage-location-list", { warehouseId: workshop.id })) as { items: unknown[] }).items,
  ).toHaveLength(3);
  await call("storage-location-delete", { storageLocationId: third.id });

  const linen: { id: string } = await call("stock-item-create", { name: "Linen", sku: "LIN", unit: "meter" });
  expect(await call("stock-item-update", { stockItemId: linen.id, minimum: 2 })).toMatchObject({ minimum: 2 });
  expect(await call("stock-item-read", { stockItemId: linen.id })).toMatchObject({ sku: "LIN" });
  const order: { id: string; number: string; lines: { id: string }[] } = await call("supplier-order-create", {
    supplierPartyId: SUPPLIER,
    lines: [{ stockItemId: linen.id, quantity: 10, unitCostAmount: 1200 }],
  });
  expect(order.number).toBe("PO-2027-0001");
  await call("supplier-order-update", { supplierOrderId: order.id, expectedOn: "2027-03-10" });
  await call("supplier-order-place", { supplierOrderId: order.id });
  const arrived: { supplierOrder: { state: string } } = await call("supplier-order-arrival-record", {
    supplierOrderLineId: order.lines[0]!.id,
    quantity: 10,
    storageLocationId: first!.id,
  });
  expect(arrived.supplierOrder.state).toBe("arrived");
  expect(await call("supplier-order-read", { supplierOrderId: order.id })).toMatchObject({ expectedOn: "2027-03-10" });
  expect(((await call("supplier-order-list", { states: ["arrived"] })) as { items: unknown[] }).items).toHaveLength(1);
  expect(
    (
      (await call("supplier-order-line-list", { supplierOrderLineIds: [order.lines[0]!.id] })) as {
        items: { state: string }[];
      }
    ).items[0]!.state,
  ).toBe("arrived");
  const canceled: { id: string } = await call("supplier-order-create", {
    supplierPartyId: SUPPLIER,
    lines: [{ stockItemId: linen.id, quantity: 1, unitCostAmount: 1 }],
  });
  expect(await call("supplier-order-cancel", { supplierOrderId: canceled.id })).toMatchObject({ state: "canceled" });

  await call("stock-movement-create", {
    kind: "use",
    stockItemId: linen.id,
    storageLocationId: first!.id,
    quantity: 2,
  });
  await call("stock-movement-create", {
    kind: "transfer",
    stockItemId: linen.id,
    fromLocationId: first!.id,
    toLocationId: second!.id,
    quantity: 3,
  });
  await call("stock-movement-create", {
    kind: "adjustment",
    stockItemId: linen.id,
    storageLocationId: second!.id,
    counted: 2,
    reason: "Counted.",
  });
  expect(
    ((await call("stock-movement-list", { stockItemId: linen.id, limit: 10 })) as { items: unknown[] }).items,
  ).toHaveLength(4);
  const reservation: { id: string } = await call("stock-reservation-create", { stockItemId: linen.id, quantity: 1 });
  expect(
    ((await call("stock-reservation-list", { stockItemId: linen.id })) as { items: unknown[] }).items,
  ).toHaveLength(1);
  await call("stock-reservation-release", { stockReservationId: reservation.id });
  const levels: { levels: Record<string, { onHand: number }> } = await call("stock-item-level-read", {
    stockItemIds: [linen.id],
  });
  expect(levels.levels[linen.id]!.onHand).toBe(7);
  expect(((await call("stock-item-list", { search: "lin" })) as { items: unknown[] }).items).toHaveLength(1);
  expect(await call("storage-location-read", { labelCode: second!.labelCode })).toMatchObject({
    items: [{ quantity: 2 }],
  });

  const spare: { id: string } = await call("stock-item-create", {
    name: "Spare",
    sku: "SPARE",
    unit: "piece",
    minimum: null,
    suppliers: [],
  });
  expect(await call("stock-item-delete", { stockItemId: spare.id })).toBeNull();
  const empty: { id: string } = await call("warehouse-create", { identifier: "empty" });
  expect(await call("warehouse-delete", { warehouseId: empty.id })).toBeNull();
});

test("answers a missing thing with its refusal", async () => {
  await expect(call("stock-item-read", { stockItemId: MISSING })).rejects.toThrow("stock-item-missing");
  await expect(call("warehouse-read", { warehouseId: MISSING })).rejects.toThrow("warehouse-missing");
  await expect(call("warehouse-label-read", { warehouseId: MISSING })).rejects.toThrow("warehouse-missing");
  await expect(call("storage-location-read", { storageLocationId: MISSING })).rejects.toThrow(
    "storage-location-missing",
  );
  await expect(call("storage-location-label-read", { storageLocationId: MISSING })).rejects.toThrow(
    "storage-location-missing",
  );
  await expect(call("supplier-order-read", { supplierOrderId: MISSING })).rejects.toThrow("supplier-order-missing");
  expect(() => operations["stock-item-list"].input.parse({ cursor: "not a cursor" })).toThrow();
});
