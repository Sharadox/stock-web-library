// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Section } from "@sharadox/interface-web-library/section";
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
const card = (name: string) => within(screen.getByRole("heading", { name }).closest("[data-card]")!);
const showLocations = (name: string) =>
  act(async () => fireEvent.click(card(name).getByRole("button", { name: "Show Locations" })));
const menu = async (label: string, item: string) => {
  await act(async () => fireEvent.click(screen.getByRole("button", { name: label })));
  await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: item })));
};

test("Add Warehouse sits in the page section's heading row, never alone in a card", async () => {
  await act(async () =>
    render(
      <Section title="Warehouses and Locations" description="Where stock is kept.">
        {section({ hideTitle: true })}
      </Section>,
    ),
  );
  const head = screen.getByRole("heading", { name: "Warehouses and Locations" }).closest("header")!;
  expect(head.contains(screen.getByRole("button", { name: "Add Warehouse" }))).toBe(true);
  // One card per warehouse, none around the Add.
  expect(document.querySelectorAll("[data-card]")).toHaveLength(2);
});

test("on its own it is its section, Add Warehouse in its heading row", async () => {
  await act(async () => render(section({})));
  const head = screen.getByRole("heading", { level: 2, name: "Warehouses and Locations" }).closest("header")!;
  expect(head.contains(screen.getByRole("button", { name: "Add Warehouse" }))).toBe(true);
});

test("each warehouse is closed at first: its name, how many locations, Show Locations and Print Labels", async () => {
  await act(async () => render(section({})));
  expect(card("WORKSHOP").getByText("1 Location")).toBeTruthy();
  expect(card("STORE").getByText("0 Locations")).toBeTruthy();
  const show = card("WORKSHOP").getByRole("button", { name: "Show Locations" });
  expect(show.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("table")).toBeNull();
  expect(card("WORKSHOP").getByRole("link", { name: "Print Labels" }).getAttribute("href")).toBe("/en/stock/label/w1");
});

test("opened, a compact table of its locations (code, label) with a search", async () => {
  const many: Warehouse = {
    ...workshop,
    locations: [
      ...workshop.locations,
      {
        id: "l2",
        warehouseId: "w1",
        warehouseIdentifier: "workshop",
        code: "S-02",
        position: 1,
        labelCode: "4F8J0ZVY",
      },
    ],
  };
  await act(async () => render(section({ warehouses: [many, store] })));
  await showLocations("WORKSHOP");
  expect(card("WORKSHOP").getByRole("button", { name: "Hide Locations" }).getAttribute("aria-expanded")).toBe("true");
  const table = within(screen.getByRole("table", { name: "Locations · WORKSHOP" }));
  expect(table.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Code", "Label", "Actions"]);
  expect(table.getByRole("link", { name: "F-01" }).getAttribute("href")).toBe("/en/stock/location/7K3M9QXZ");
  expect(table.getByText("4F8J0ZVY")).toBeTruthy();
  const search = card("WORKSHOP").getByRole("searchbox", { name: "Search Locations" });
  fireEvent.change(search, { target: { value: "4f8" } });
  expect(table.queryByText("F-01")).toBeNull();
  expect(table.getByText("S-02")).toBeTruthy();
  fireEvent.change(search, { target: { value: "nothing" } });
  expect(card("WORKSHOP").getByText("No location matches.")).toBeTruthy();
  await act(async () => fireEvent.click(card("WORKSHOP").getByRole("button", { name: "Hide Locations" })));
  expect(screen.queryByRole("table")).toBeNull();
  await showLocations("STORE");
  expect(card("STORE").getByText("No locations yet.")).toBeTruthy();
});

test("a location's Delete is in its row's More menu; a warehouse's in its own More menu", async () => {
  const onDeleteLocation = vi.fn(async () => null);
  const onDeleteWarehouse = vi.fn(async () => null);
  await act(async () => render(section({ onDeleteLocation, onDeleteWarehouse })));
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  await showLocations("WORKSHOP");
  await menu("More for F-01", "Delete");
  expect(onDeleteLocation).toHaveBeenCalledWith("l1");
  expect(screen.queryByText("F-01")).toBeNull();
  await menu("More for WORKSHOP", "Delete");
  expect(onDeleteWarehouse).toHaveBeenCalledWith("w1");
  expect(screen.queryByRole("heading", { name: "WORKSHOP" })).toBeNull();
});

test("adds a warehouse and a location at once", async () => {
  const onCreateWarehouse = vi.fn(async () => null);
  const onCreateLocation = vi.fn(async () => null);
  await act(async () => render(section({ onCreateWarehouse, onCreateLocation })));
  fireEvent.click(screen.getByRole("button", { name: "Add Warehouse" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Identifier" }), { target: { value: " annex " } });
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Identifier" }).closest("form")!));
  expect(onCreateWarehouse).toHaveBeenCalledWith({ identifier: "annex" });
  expect(screen.getByRole("heading", { name: "ANNEX" })).toBeTruthy();
  await showLocations("STORE");
  fireEvent.click(card("STORE").getByRole("button", { name: "Add Location" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Code" }), { target: { value: "s-02" } });
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Code" }).closest("form")!));
  expect(onCreateLocation).toHaveBeenCalledWith({ warehouseId: "w2", code: "S-02" });
  expect(screen.getByText("S-02")).toBeTruthy();
});

test("takes a refused deletion back, cancels forms, and shows plain identifiers without links", async () => {
  const onDeleteLocation = vi.fn(async () => ({ reason: "storage-location-in-use" }));
  await act(async () =>
    render(
      section({
        onDeleteLocation,
        warehouseName: undefined,
        labelHref: undefined,
        locationHref: undefined,
        onDeleteWarehouse: undefined,
        locale: "pt",
      }),
    ),
  );
  expect(screen.getByRole("heading", { name: "workshop" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Mais para workshop" })).toBeNull();
  await act(async () => fireEvent.click(card("workshop").getByRole("button", { name: "Mostrar Localizações" })));
  expect(screen.queryByRole("link")).toBeNull();
  await menu("Mais para F-01", "Eliminar");
  expect(await screen.findByText("O histórico do stock refere esta localização, por isso fica.")).toBeTruthy();
  expect(screen.getByText("F-01")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Adicionar Armazém" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  fireEvent.click(card("workshop").getByRole("button", { name: "Adicionar Localização" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("textbox")).toBeNull();
});

test("shows a skeleton and Add disabled while the warehouses are on their way, then the empty state", async () => {
  render(section({ warehouses: new Promise(() => {}) }));
  await act(async () => {});
  expect((screen.getByRole("button", { name: "Add Warehouse" }) as HTMLButtonElement).disabled).toBe(true);
  cleanup();
  await act(async () => render(section({ warehouses: Promise.resolve([]) })));
  expect(screen.getByText("No Warehouses Yet")).toBeTruthy();
});

test("hideTitle: under a section heading that already says it, no title of its own", async () => {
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

  await showLocations("STORE");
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
  await showLocations("STORE");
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
  await showLocations("WORKSHOP");
  fireEvent.click(card("WORKSHOP").getByRole("button", { name: "Add Location" }));
  const code = screen.getByRole("textbox", { name: "Code" });
  fireEvent.change(code, { target: { value: "f-01" } });
  await act(async () => fireEvent.submit(code.closest("form")!));
  expect(onCreateLocation).toHaveBeenCalledWith({ warehouseId: "w1", code: "F-01" });
  expect(code.getAttribute("aria-invalid")).toBe("true");
  expect(notifications(code)).toContain(within(code.closest("form")!).getByRole("alert").textContent);
});

test("a warehouse's head buttons are one row whose words never wrap: too narrow, they show only their icons, their words still their names and their tips", async () => {
  await act(async () => render(section({})));
  for (const name of ["Show Locations", "Print Labels"]) {
    const button = screen.getAllByRole(name === "Print Labels" ? "link" : "button", { name })[0]!;
    expect(button.hasAttribute("data-button-icon")).toBe(true);
    // The group's own tip says the words, never the browser's title on top of it.
    expect(button.hasAttribute("title")).toBe(false);
    const group = button.closest("[data-button-group]")!;
    expect(group).not.toBeNull();
    expect(group.hasAttribute("data-wrap")).toBe(false);
  }
});
