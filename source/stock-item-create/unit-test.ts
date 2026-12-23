import { afterAll, beforeAll, expect, test } from "vitest";
import { adjustStock } from "@sharadox/stock-web-library/stock-adjust";
import { createStockItem } from "@sharadox/stock-web-library/stock-item-create";
import { deleteStockItem } from "@sharadox/stock-web-library/stock-item-delete";
import { listStockItems } from "@sharadox/stock-web-library/stock-item-list";
import { readStockItem } from "@sharadox/stock-web-library/stock-item-read";
import { readStockItems } from "@sharadox/stock-web-library/stock-item-select";
import { updateStockItem } from "@sharadox/stock-web-library/stock-item-update";
import { readStockLevels } from "@sharadox/stock-web-library/stock-level-read";
import { createStockReservation } from "@sharadox/stock-web-library/stock-reservation-create";
import { createWarehouse } from "@sharadox/stock-web-library/warehouse-create";
import { readWarehouse } from "@sharadox/stock-web-library/warehouse-read";
import { createTestStockDatabase } from "@sharadox/stock-web-library/test-stock-database";
import type { TestStockDatabase } from "@sharadox/stock-web-library/test-stock-database/type";

let memory: TestStockDatabase;
let shelves: string[];
beforeAll(async () => {
  memory = await createTestStockDatabase();
  const warehouseId = await createWarehouse(memory.database, { identifier: "workshop", locations: ["F-01", "F-02"] });
  shelves = (await readWarehouse(memory.database, warehouseId))!.locations.map(({ id }) => id);
});
afterAll(() => memory.close());

const EUR = { currency: "EUR" };
const SUPPLIER = "0190f0b8-0000-7000-8000-0000000000b1";
const OTHER = "0190f0b8-0000-7000-8000-0000000000b2";
const MISSING = "0190f0b8-0000-7000-8000-0000000000ff";

test("adds a stock item with its unit, minimum and suppliers' prices, cheapest first", async () => {
  const linen = await createStockItem(
    memory.database,
    {
      name: "Linen, Natural",
      sku: "LIN-NAT",
      unit: "meter",
      minimum: 20,
      suppliers: [
        { supplierPartyId: SUPPLIER, reference: "L-204", unitCostAmount: 1450 },
        { supplierPartyId: OTHER, reference: "N/204", unitCostAmount: 1250 },
      ],
    },
    EUR,
  );
  expect(linen).toMatchObject({
    name: "Linen, Natural",
    sku: "LIN-NAT",
    unit: "meter",
    minimum: 20,
    level: { onHand: 0, reserved: 0, free: 0, places: [] },
  });
  expect(linen.suppliers).toEqual([
    { supplierPartyId: OTHER, reference: "N/204", unitCost: { amount: 1250, currency: "EUR" } },
    { supplierPartyId: SUPPLIER, reference: "L-204", unitCost: { amount: 1450, currency: "EUR" } },
  ]);
  const foam = await createStockItem(memory.database, { name: "Foam 40 mm", sku: "FOA-40", unit: "piece" }, EUR);
  expect(foam).toMatchObject({ unit: "piece", minimum: null, suppliers: [] });
  for (const unit of ["square-meter", "kilogram"] as const)
    expect((await createStockItem(memory.database, { name: unit, sku: `U-${unit}`, unit }, EUR)).unit).toBe(unit);
});

test("takes an empty or missing supplier's reference as none, and keeps a reference given", async () => {
  const velvet = await createStockItem(
    memory.database,
    {
      name: "Velvet, Blue",
      sku: "VEL-BLU",
      unit: "meter",
      suppliers: [
        { supplierPartyId: SUPPLIER, reference: "", unitCostAmount: 2450 },
        { supplierPartyId: OTHER, reference: null, unitCostAmount: 2500 },
      ],
    },
    EUR,
  );
  expect(velvet.suppliers.map(({ reference }) => reference)).toEqual([null, null]);
  const named = await updateStockItem(
    memory.database,
    { stockItemId: velvet.id, suppliers: [{ supplierPartyId: SUPPLIER, reference: "VL-2231", unitCostAmount: 2450 }] },
    EUR,
  );
  expect(named.suppliers).toEqual([
    { supplierPartyId: SUPPLIER, reference: "VL-2231", unitCost: { amount: 2450, currency: "EUR" } },
  ]);
  const unnamed = await updateStockItem(
    memory.database,
    { stockItemId: velvet.id, suppliers: [{ supplierPartyId: SUPPLIER, unitCostAmount: 2400 }] },
    EUR,
  );
  expect(unnamed.suppliers).toEqual([
    { supplierPartyId: SUPPLIER, reference: null, unitCost: { amount: 2400, currency: "EUR" } },
  ]);
});

test("refuses names, SKUs, units, suppliers and minimums that aren't right", async () => {
  const base = { name: "Rail", sku: "RAIL-1", unit: "piece" as const };
  await expect(createStockItem(memory.database, { ...base, name: " Rail" }, EUR)).rejects.toThrow("name-invalid");
  await expect(createStockItem(memory.database, { ...base, sku: "" }, EUR)).rejects.toThrow("sku-invalid");
  await expect(createStockItem(memory.database, { ...base, unit: "liter" as "piece" }, EUR)).rejects.toThrow(
    "unit-invalid",
  );
  await expect(createStockItem(memory.database, { ...base, sku: "lin-nat" }, EUR)).rejects.toThrow("sku-taken");
  await expect(createStockItem(memory.database, { ...base, minimum: 0 }, EUR)).rejects.toThrow("quantity-invalid");
  const supplier = { supplierPartyId: SUPPLIER, reference: "R", unitCostAmount: 100 };
  await expect(createStockItem(memory.database, { ...base, suppliers: [supplier, supplier] }, EUR)).rejects.toThrow(
    "lines-invalid",
  );
  await expect(
    createStockItem(memory.database, { ...base, suppliers: [{ ...supplier, reference: " R" }] }, EUR),
  ).rejects.toThrow("reference-invalid");
  await expect(
    createStockItem(memory.database, { ...base, suppliers: [{ ...supplier, reference: "R".repeat(101) }] }, EUR),
  ).rejects.toThrow("reference-invalid");
  await expect(
    createStockItem(memory.database, { ...base, suppliers: [{ ...supplier, unitCostAmount: -1 }] }, EUR),
  ).rejects.toThrow("amount-invalid");
  expect(await readStockItem(memory.database, MISSING, EUR)).toBeNull();
});

test("changes a stock item, its unit only while nothing names it, and deletes an unused one", async () => {
  const item = await createStockItem(memory.database, { name: "Webbing", sku: "WEB-1", unit: "meter" }, EUR);
  const changed = await updateStockItem(
    memory.database,
    {
      stockItemId: item.id,
      name: "Webbing, Elastic",
      unit: "piece",
      minimum: 5,
      suppliers: [{ supplierPartyId: SUPPLIER, reference: "W1", unitCostAmount: 90 }],
    },
    EUR,
  );
  expect(changed).toMatchObject({ name: "Webbing, Elastic", sku: "WEB-1", unit: "piece", minimum: 5 });
  expect(changed.suppliers).toHaveLength(1);
  const again = await updateStockItem(
    memory.database,
    { stockItemId: item.id, sku: "WEB-2", unit: "piece", minimum: null, suppliers: [] },
    EUR,
  );
  expect(again).toMatchObject({ name: "Webbing, Elastic", sku: "WEB-2", minimum: null, suppliers: [] });
  expect((await updateStockItem(memory.database, { stockItemId: item.id, name: "Webbing" }, EUR)).minimum).toBeNull();
  await expect(updateStockItem(memory.database, { stockItemId: item.id, sku: "LIN-NAT" }, EUR)).rejects.toThrow(
    "sku-taken",
  );
  await expect(updateStockItem(memory.database, { stockItemId: MISSING, name: "X" }, EUR)).rejects.toThrow(
    "stock-item-missing",
  );
  await expect(
    updateStockItem(
      memory.database,
      { stockItemId: item.id, suppliers: [{ supplierPartyId: SUPPLIER, reference: "W1 ", unitCostAmount: 1 }] },
      EUR,
    ),
  ).rejects.toThrow("reference-invalid");
  await createStockReservation(memory.database, { stockItemId: item.id, quantity: 1 });
  await expect(updateStockItem(memory.database, { stockItemId: item.id, unit: "meter" }, EUR)).rejects.toThrow(
    "stock-item-in-use",
  );
  await expect(deleteStockItem(memory.database, item.id)).rejects.toThrow("stock-item-in-use");
  const spare = await createStockItem(memory.database, { name: "Spare", sku: "SPARE", unit: "piece" }, EUR);
  await deleteStockItem(memory.database, spare.id);
  await expect(deleteStockItem(memory.database, spare.id)).rejects.toThrow("stock-item-missing");
});

test("lists the catalogue by name with each item's stock, searched, paged, or under its minimum", async () => {
  const velvet = await createStockItem(
    memory.database,
    { name: "Velvet, Green", sku: "VEL-GRN", unit: "meter", minimum: 3 },
    EUR,
  );
  await adjustStock(memory.database, {
    stockItemId: velvet.id,
    storageLocationId: shelves[0]!,
    counted: 4,
    reason: "Counted.",
  });
  await adjustStock(memory.database, {
    stockItemId: velvet.id,
    storageLocationId: shelves[1]!,
    counted: 1.5,
    reason: "Counted.",
  });
  await createStockReservation(memory.database, { stockItemId: velvet.id, quantity: 2 });
  const [found] = (await listStockItems(memory.database, { search: "vel GRN" }, EUR)).items;
  expect(found!.level).toEqual({
    onHand: 5.5,
    reserved: 2,
    free: 3.5,
    places: [
      {
        storageLocationId: shelves[0],
        warehouseId: expect.any(String),
        warehouseIdentifier: "workshop",
        code: "F-01",
        quantity: 4,
      },
      {
        storageLocationId: shelves[1],
        warehouseId: expect.any(String),
        warehouseIdentifier: "workshop",
        code: "F-02",
        quantity: 1.5,
      },
    ],
  });
  expect((await listStockItems(memory.database, { search: "100%" }, EUR)).items).toEqual([]);
  const first = await listStockItems(memory.database, { limit: 2 }, EUR);
  expect(first.items.map(({ name }) => name)).toEqual(["Foam 40 mm", "kilogram"]);
  const second = await listStockItems(memory.database, { limit: 2, cursor: first.nextCursor }, EUR);
  expect(second.items[0]!.name).toBe("Linen, Natural");
  expect((await listStockItems(memory.database, { belowMinimum: true }, EUR)).items.map(({ sku }) => sku)).toEqual([
    "LIN-NAT",
  ]);
  await createStockReservation(memory.database, { stockItemId: velvet.id, quantity: 1 });
  expect((await listStockItems(memory.database, { belowMinimum: true }, EUR)).items.map(({ sku }) => sku)).toEqual([
    "LIN-NAT",
    "VEL-GRN",
  ]);
  expect(await readStockItems(memory.database, [], EUR)).toEqual([]);
  expect(await readStockLevels(memory.database, [])).toEqual({});
});
