// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { WarehouseSection } from "@sharadox/stock-web-library/warehouse-section";
import type { WarehouseSectionProperties } from "@sharadox/stock-web-library/warehouse-section/type";
import type { Warehouse } from "@sharadox/stock-web-library/stock/type";

afterEach(cleanup);

const workshop: Warehouse = {
  id: "w1",
  identifier: "workshop",
  addressId: null,
  locations: [
    { id: "l1", warehouseId: "w1", warehouseIdentifier: "workshop", code: "F-01", position: 0, labelCode: "7K3M9QXZ" },
  ],
};
const store: Warehouse = { id: "w2", identifier: "store", addressId: null, locations: [] };

const section = (properties: Partial<WarehouseSectionProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <WarehouseSection
      locale="en"
      warehouses={[workshop, store]}
      warehouseName={(identifier) => identifier.toUpperCase()}
      labelHref={(warehouse) => `/en/stock/label/${warehouse.id}`}
      locationHref={(location) => `/en/stock/location/${location.labelCode}`}
      onCreateWarehouse={vi.fn(async () => null)}
      onDeleteWarehouse={vi.fn(async () => null)}
      onCreateLocation={vi.fn(async () => null)}
      onDeleteLocation={vi.fn(async () => null)}
      {...properties}
    />
  </ToastProvider>
);
const card = (name: string) => within(screen.getByRole("heading", { name }).closest("div")!.parentElement!);

test("shows each warehouse's card with its locations, labels and Print Labels", () => {
  render(section({}));
  expect(screen.getByRole("heading", { name: "Warehouses and Locations" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "F-01" }).getAttribute("href")).toBe("/en/stock/location/7K3M9QXZ");
  expect(screen.getByText("7K3M9QXZ")).toBeTruthy();
  expect(screen.getAllByRole("link", { name: "Print Labels" })[0]!.getAttribute("href")).toBe("/en/stock/label/w1");
  expect(screen.getByText("No locations yet.")).toBeTruthy();
});

test("adds a warehouse and a location at once, and deletes both", async () => {
  const onCreateWarehouse = vi.fn(async () => null);
  const onCreateLocation = vi.fn(async () => null);
  const onDeleteLocation = vi.fn(async () => null);
  const onDeleteWarehouse = vi.fn(async () => null);
  render(section({ onCreateWarehouse, onCreateLocation, onDeleteLocation, onDeleteWarehouse }));
  fireEvent.click(screen.getByRole("button", { name: "Add Warehouse" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Identifier" }), { target: { value: " annex " } });
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Identifier" }).closest("form")!));
  expect(onCreateWarehouse).toHaveBeenCalledWith({ identifier: "annex" });
  expect(screen.getByRole("heading", { name: "ANNEX" })).toBeTruthy();
  fireEvent.click(card("STORE").getByRole("button", { name: "Add Location" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Code" }), { target: { value: "s-02" } });
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Code" }).closest("form")!));
  expect(onCreateLocation).toHaveBeenCalledWith({ warehouseId: "w2", code: "S-02" });
  expect(screen.getByText("S-02")).toBeTruthy();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Delete F-01" })));
  expect(onDeleteLocation).toHaveBeenCalledWith("l1");
  await act(async () => fireEvent.click(card("WORKSHOP").getByRole("button", { name: "Delete" })));
  expect(onDeleteWarehouse).toHaveBeenCalledWith("w1");
  expect(screen.queryByRole("heading", { name: "WORKSHOP" })).toBeNull();
});

test("takes a refused deletion back, cancels forms, and shows plain identifiers without links", async () => {
  const onDeleteLocation = vi.fn(async () => ({ reason: "storage-location-in-use" }));
  render(
    section({
      onDeleteLocation,
      warehouseName: undefined,
      labelHref: undefined,
      locationHref: undefined,
      onDeleteWarehouse: undefined,
      locale: "pt",
    }),
  );
  expect(screen.getByRole("heading", { name: "workshop" })).toBeTruthy();
  expect(screen.queryByRole("link")).toBeNull();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Eliminar F-01" })));
  expect(await screen.findByText("O histórico do stock refere esta localização, por isso fica.")).toBeTruthy();
  expect(screen.getByText("F-01")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Adicionar Armazém" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  fireEvent.click(card("store").getByRole("button", { name: "Adicionar Localização" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("textbox")).toBeNull();
});

test("shows a skeleton and no Add while the warehouses are on their way, then the empty state", async () => {
  render(section({ warehouses: new Promise(() => {}) }));
  expect((screen.getByRole("button", { name: "Add Warehouse" }) as HTMLButtonElement).disabled).toBe(true);
  cleanup();
  await act(async () => render(section({ warehouses: Promise.resolve([]) })));
  expect(screen.getByText("No Warehouses Yet")).toBeTruthy();
});

test("hideTitle: under a section heading that already says it, the card has no title of its own", async () => {
  await act(async () => render(section({ hideTitle: true })));
  expect(screen.queryByRole("heading", { name: "Warehouses and Locations" })).toBeNull();
});
