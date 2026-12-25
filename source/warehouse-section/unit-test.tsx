// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { WarehouseSection } from "@sharadox/stock-web-library/warehouse-section";
import type { WarehouseSectionProperties } from "@sharadox/stock-web-library/warehouse-section/type";
import type { Warehouse } from "@sharadox/stock-web-library/stock/type";

afterEach(cleanup);
// Each card tells where its action sits and each button its look (the interface's classes are empty here).
vi.mock("@sharadox/interface-web-library/card", async (original) => {
  const { Card } = await original<typeof import("@sharadox/interface-web-library/card")>();
  return {
    Card: (properties: Parameters<typeof Card>[0]) => (
      <div data-action-place={properties.actionPlace ?? "middle"}>
        <Card {...properties} />
      </div>
    ),
  };
});
vi.mock("@sharadox/interface-web-library/button", async (original) => {
  const { Button } = await original<typeof import("@sharadox/interface-web-library/button")>();
  return {
    Button: (properties: Parameters<typeof Button>[0]) => (
      <Button {...properties} data-look={properties.look ?? "primary"} />
    ),
  };
});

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

test("a card's actions sit on its heading's line, never beside its list; Delete is a secondary button", () => {
  render(section({ onDeleteWarehouse: vi.fn(async () => null) }));
  const places = [...document.querySelectorAll("[data-action-place]")].map((card) =>
    card.getAttribute("data-action-place"),
  );
  expect(places.length).toBeGreaterThan(1);
  expect(new Set(places)).toEqual(new Set(["head"]));
  const removes = screen.getAllByRole("button", { name: "Delete" });
  expect(removes.map((button) => button.getAttribute("data-look"))).toEqual(removes.map(() => "secondary"));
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

test("a refused warehouse or location keeps its form open as typed, the refusal on its field", async () => {
  const onCreateWarehouse = vi.fn(async () => ({ reason: "identifier-taken" }) as { reason: string } | null);
  const onCreateLocation = vi.fn(async () => ({ reason: "code-taken" }) as { reason: string } | null);
  render(section({ onCreateWarehouse, onCreateLocation }));
  fireEvent.click(screen.getByRole("button", { name: "Add Warehouse" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Identifier" }), { target: { value: "store" } });
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Identifier" }).closest("form")!));
  const identifier = screen.getByRole("textbox", { name: "Identifier" }) as HTMLInputElement;
  expect(identifier.value).toBe("store");
  expect(identifier.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getAllByText("Another warehouse has that identifier.").length).toBeGreaterThan(0);
  // One already listed goes to the server too.
  expect(onCreateWarehouse).toHaveBeenCalledWith({ identifier: "store" });
  // Any other the server refuses shows on the field too.
  fireEvent.change(identifier, { target: { value: "store-2" } });
  await act(async () => fireEvent.submit(identifier.closest("form")!));
  expect(onCreateWarehouse).toHaveBeenCalledWith({ identifier: "store-2" });
  expect(identifier.getAttribute("aria-invalid")).toBe("true");
  onCreateWarehouse.mockImplementation(async () => null);
  fireEvent.change(identifier, { target: { value: "annex" } });
  await act(async () => fireEvent.submit(identifier.closest("form")!));
  expect(screen.queryByRole("textbox", { name: "Identifier" })).toBeNull();

  fireEvent.click(card("STORE").getByRole("button", { name: "Add Location" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Code" }), { target: { value: "s-01" } });
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Code" }).closest("form")!));
  const code = screen.getByRole("textbox", { name: "Code" }) as HTMLInputElement;
  expect(code.value).toBe("s-01");
  expect(code.getAttribute("aria-invalid")).toBe("true");
  expect(card("STORE").queryByText("S-01")).toBeNull();
  onCreateLocation.mockImplementation(async () => null);
  await act(async () => fireEvent.submit(code.closest("form")!));
  expect(screen.queryByRole("textbox", { name: "Code" })).toBeNull();
  expect(card("STORE").getByText("S-01")).toBeTruthy();
});

test("a warehouse or location that failed to reach the server keeps its form open with nothing marked", async () => {
  const offline = async (): Promise<null> => {
    throw new Error("offline");
  };
  render(section({ onCreateWarehouse: vi.fn(offline), onCreateLocation: vi.fn(offline) }));
  fireEvent.click(screen.getByRole("button", { name: "Add Warehouse" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Identifier" }), { target: { value: "annex" } });
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Identifier" }).closest("form")!));
  expect(screen.getByRole("textbox", { name: "Identifier" }).getAttribute("aria-invalid")).toBeNull();
  fireEvent.click(card("STORE").getByRole("button", { name: "Add Location" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Code" }), { target: { value: "s-01" } });
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Code" }).closest("form")!));
  expect(screen.getByRole("textbox", { name: "Code" }).getAttribute("aria-invalid")).toBeNull();
});

test("a warehouse identifier or location code already listed still asks the server: its refusal shows on its field and as a notification", async () => {
  const onCreateWarehouse = vi.fn(async () => ({ reason: "identifier-taken" }));
  const onCreateLocation = vi.fn(async () => ({ reason: "code-taken" }));
  render(section({ onCreateWarehouse, onCreateLocation }));
  // The notifications: the alerts outside the field being refused.
  const notifications = (field: HTMLElement) =>
    screen
      .getAllByRole("alert")
      .filter((alert) => !field.closest("form")!.contains(alert))
      .map((alert) => alert.textContent);
  fireEvent.click(screen.getByRole("button", { name: "Add Warehouse" }));
  const identifier = screen.getByRole("textbox", { name: "Identifier" });
  fireEvent.change(identifier, { target: { value: "store" } });
  await act(async () => fireEvent.submit(identifier.closest("form")!));
  expect(onCreateWarehouse).toHaveBeenCalledWith({ identifier: "store" });
  expect(identifier.getAttribute("aria-invalid")).toBe("true");
  expect(notifications(identifier)).toContain("Another warehouse has that identifier.");
  // Listed once, never twice.
  expect(screen.getAllByRole("heading", { name: "STORE" })).toHaveLength(1);
  fireEvent.click(card("WORKSHOP").getByRole("button", { name: "Add Location" }));
  const code = screen.getByRole("textbox", { name: "Code" });
  fireEvent.change(code, { target: { value: "f-01" } });
  await act(async () => fireEvent.submit(code.closest("form")!));
  expect(onCreateLocation).toHaveBeenCalledWith({ warehouseId: "w1", code: "F-01" });
  expect(code.getAttribute("aria-invalid")).toBe("true");
  expect(notifications(code)).toContain(within(code.closest("form")!).getByRole("alert").textContent);
});
