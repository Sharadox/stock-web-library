import { afterAll, beforeAll, expect, test } from "vitest";
import { createWarehouse } from "@sharadox/stock-web-library/warehouse-create";
import { deleteWarehouse } from "@sharadox/stock-web-library/warehouse-delete";
import { listWarehouses } from "@sharadox/stock-web-library/warehouse-list";
import { readWarehouse } from "@sharadox/stock-web-library/warehouse-read";
import { updateWarehouse } from "@sharadox/stock-web-library/warehouse-update";
import { createStorageLocation } from "@sharadox/stock-web-library/storage-location-create";
import { deleteStorageLocation } from "@sharadox/stock-web-library/storage-location-delete";
import { listStorageLocations } from "@sharadox/stock-web-library/storage-location-list";
import { readStorageLocation } from "@sharadox/stock-web-library/storage-location-read";
import { updateStorageLocation } from "@sharadox/stock-web-library/storage-location-update";
import { createTestStockDatabase } from "@sharadox/stock-web-library/test-stock-database";
import type { TestStockDatabase } from "@sharadox/stock-web-library/test-stock-database/type";

let memory: TestStockDatabase;
beforeAll(async () => {
  memory = await createTestStockDatabase();
});
afterAll(() => memory.close());

const ADDRESS = "0190f0b8-0000-7000-8000-0000000000a1";
const MISSING = "0190f0b8-0000-7000-8000-0000000000ff";

test("creates a warehouse with its address and locations, each labeled, and lists them in order", async () => {
  const workshop = await createWarehouse(memory.database, {
    identifier: "workshop",
    addressId: ADDRESS,
    locations: ["F-01", "F-03", "F-02"],
  });
  const store = await createWarehouse(memory.database, { identifier: "store" });
  const found = await readWarehouse(memory.database, workshop);
  expect(found).toMatchObject({ id: workshop, identifier: "workshop", addressId: ADDRESS });
  expect(found!.locations.map(({ code, position }) => [code, position])).toEqual([
    ["F-01", 0],
    ["F-03", 1],
    ["F-02", 2],
  ]);
  expect(found!.locations[0]!.labelCode).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
  expect(found!.locations[0]!.warehouseIdentifier).toBe("workshop");
  expect((await listWarehouses(memory.database)).map(({ identifier }) => identifier)).toEqual(["store", "workshop"]);
  expect((await readWarehouse(memory.database, store))!.addressId).toBeNull();
  expect(await readWarehouse(memory.database, MISSING)).toBeNull();
});

test("refuses identifiers and codes that aren't shaped right or are taken", async () => {
  await expect(createWarehouse(memory.database, { identifier: "Main Store" })).rejects.toThrow("identifier-invalid");
  await createWarehouse(memory.database, { identifier: "annex" });
  await expect(createWarehouse(memory.database, { identifier: "annex" })).rejects.toThrow("identifier-taken");
  await expect(createWarehouse(memory.database, { identifier: "attic", locations: ["a 1"] })).rejects.toThrow(
    "code-invalid",
  );
  await expect(createWarehouse(memory.database, { identifier: "attic", locations: ["A-1", "A-1"] })).rejects.toThrow(
    "code-taken",
  );
  expect((await listWarehouses(memory.database)).some(({ identifier }) => identifier === "attic")).toBe(false);
});

test("renames a warehouse, sets or removes its address, and deletes it while nothing is stored", async () => {
  const id = await createWarehouse(memory.database, { identifier: "garage", locations: ["G-1"] });
  await updateWarehouse(memory.database, { warehouseId: id, identifier: "garage-2", addressId: ADDRESS });
  expect(await readWarehouse(memory.database, id)).toMatchObject({ identifier: "garage-2", addressId: ADDRESS });
  await updateWarehouse(memory.database, { warehouseId: id, addressId: MISSING });
  expect((await readWarehouse(memory.database, id))!.addressId).toBe(MISSING);
  await updateWarehouse(memory.database, { warehouseId: id, addressId: null });
  expect((await readWarehouse(memory.database, id))!.addressId).toBeNull();
  await updateWarehouse(memory.database, { warehouseId: id });
  await expect(updateWarehouse(memory.database, { warehouseId: id, identifier: "annex" })).rejects.toThrow(
    "identifier-taken",
  );
  await expect(updateWarehouse(memory.database, { warehouseId: MISSING, identifier: "x" })).rejects.toThrow(
    "warehouse-missing",
  );
  await expect(updateWarehouse(memory.database, { warehouseId: MISSING })).rejects.toThrow("warehouse-missing");
  await deleteWarehouse(memory.database, id);
  expect(await readWarehouse(memory.database, id)).toBeNull();
  await expect(deleteWarehouse(memory.database, id)).rejects.toThrow("warehouse-missing");
});

test("adds, moves, renames, reads and deletes storage locations", async () => {
  const id = await createWarehouse(memory.database, { identifier: "depot" });
  const first = await createStorageLocation(memory.database, { warehouseId: id, code: "D-1" });
  const second = await createStorageLocation(memory.database, { warehouseId: id, code: "D-2" });
  expect([first.position, second.position]).toEqual([0, 1]);
  const third = await createStorageLocation(memory.database, { warehouseId: id, code: "D-0", position: 0 });
  expect((await listStorageLocations(memory.database, { warehouseId: id })).map(({ code }) => code)).toEqual([
    "D-0",
    "D-1",
    "D-2",
  ]);
  expect((await listStorageLocations(memory.database)).length).toBeGreaterThan(3);
  await expect(createStorageLocation(memory.database, { warehouseId: id, code: "D-1" })).rejects.toThrow("code-taken");
  await expect(createStorageLocation(memory.database, { warehouseId: MISSING, code: "D-1" })).rejects.toThrow(
    "warehouse-missing",
  );
  await expect(createStorageLocation(memory.database, { warehouseId: id, code: "D-9", position: -1 })).rejects.toThrow(
    "code-invalid",
  );
  await updateStorageLocation(memory.database, { storageLocationId: third.id, code: "D-3", position: 5 });
  const read = await readStorageLocation(memory.database, { labelCode: third.labelCode });
  expect(read).toMatchObject({ id: third.id, code: "D-3", position: 5, warehouseIdentifier: "depot", items: [] });
  expect(await readStorageLocation(memory.database, { storageLocationId: second.id })).toMatchObject({ code: "D-2" });
  expect(await readStorageLocation(memory.database, { labelCode: "00000000" })).toBeNull();
  await updateStorageLocation(memory.database, { storageLocationId: third.id });
  await updateStorageLocation(memory.database, { storageLocationId: third.id, position: 4 });
  await expect(updateStorageLocation(memory.database, { storageLocationId: third.id, position: -2 })).rejects.toThrow(
    "code-invalid",
  );
  await expect(updateStorageLocation(memory.database, { storageLocationId: third.id, code: "D-1" })).rejects.toThrow(
    "code-taken",
  );
  await expect(updateStorageLocation(memory.database, { storageLocationId: MISSING, code: "D-8" })).rejects.toThrow(
    "storage-location-missing",
  );
  await expect(updateStorageLocation(memory.database, { storageLocationId: MISSING })).rejects.toThrow(
    "storage-location-missing",
  );
  await deleteStorageLocation(memory.database, third.id);
  await expect(deleteStorageLocation(memory.database, third.id)).rejects.toThrow("storage-location-missing");
});

test("makes a new label code when one is taken", async () => {
  const id = await createWarehouse(memory.database, { identifier: "loft" });
  const taken = await createStorageLocation(memory.database, { warehouseId: id, code: "L-1" });
  const codes = [taken.labelCode, "QQQQQQQQ"];
  const made = await createStorageLocation(memory.database, {
    warehouseId: id,
    code: "L-2",
    createLabelCode: () => codes.shift()!,
  });
  expect(made.labelCode).toBe("QQQQQQQQ");
});
