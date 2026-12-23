// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { StorageLocationCard } from "@sharadox/stock-web-library/storage-location-card";
import type { StorageLocationCardProperties } from "@sharadox/stock-web-library/storage-location-card/type";
import type { StockItem } from "@sharadox/stock-web-library/stock/type";

afterEach(cleanup);

const location = {
  id: "here",
  warehouseId: "w1",
  warehouseIdentifier: "workshop",
  code: "F-03",
  position: 0,
  labelCode: "7K3M9QXZ",
  items: [
    { stockItemId: "linen", name: "Linen", sku: "LIN", unit: "meter" as const, quantity: 4 },
    { stockItemId: "zip", name: "Zip", sku: "ZIP", unit: "piece" as const, quantity: 2 },
  ],
};
const place = (storageLocationId: string, code: string, quantity: number) => ({
  storageLocationId,
  warehouseId: "w1",
  warehouseIdentifier: "workshop",
  code,
  quantity,
});
const item = (id: string, name: string, places: ReturnType<typeof place>[]): StockItem => ({
  id,
  name,
  sku: name.slice(0, 3).toUpperCase(),
  unit: id === "foam" ? "piece" : "meter",
  minimum: null,
  suppliers: [],
  level: { onHand: 0, reserved: 0, free: 0, places },
});
const stockItems = [
  item("linen", "Linen", [place("here", "F-03", 4), place("far", "F-09", 6)]),
  item("foam", "Foam", [place("gone", "F-10", 0), place("far", "F-09", 3)]),
  item("zip", "Zip", [place("here", "F-03", 2)]),
];
const card = (properties: Partial<StorageLocationCardProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <StorageLocationCard
      locale="en"
      location={location}
      stockItems={stockItems}
      warehouseName={(identifier) => (identifier === "workshop" ? "Workshop" : identifier)}
      onTransfer={vi.fn(async () => null)}
      {...properties}
    >
      <p>Client items kept here</p>
    </StorageLocationCard>
  </ToastProvider>
);
const choose = (dialog: ReturnType<typeof within>, label: string, option: string) => {
  fireEvent.click(dialog.getByRole("combobox", { name: label }));
  fireEvent.click(dialog.getByRole("option", { name: option }));
};

test("shows the location and what is there, with the application's own pieces", () => {
  render(card({}));
  expect(screen.getByRole("heading", { name: "Workshop · F-03" })).toBeTruthy();
  expect(screen.getByText("7K3M9QXZ")).toBeTruthy();
  expect(screen.getByText("4 m")).toBeTruthy();
  expect(screen.getByText("Client items kept here")).toBeTruthy();
});

test("moves stock here at once, adding to an item there or a new one", async () => {
  const onTransfer = vi.fn(async () => null);
  render(card({ onTransfer }));
  fireEvent.click(screen.getAllByRole("button", { name: "Move Here" })[0]!);
  let dialog = within(screen.getByRole("dialog", { name: "Move Here · F-03" }));
  expect(dialog.queryByRole("option", { name: "Zip · ZIP" })).toBeNull();
  choose(dialog, "Item", "Linen · LIN");
  choose(dialog, "From", "Workshop · F-09 · 6 m");
  fireEvent.change(dialog.getByRole("spinbutton", { name: "Quantity" }), { target: { value: "2.5" } });
  fireEvent.blur(dialog.getByRole("spinbutton", { name: "Quantity" }));
  await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Move Here" })));
  expect(onTransfer).toHaveBeenCalledWith({
    stockItemId: "linen",
    fromStorageLocationId: "far",
    toStorageLocationId: "here",
    quantity: 2.5,
  });
  expect(screen.getByText("6.5 m")).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: "Move Here" })[0]!);
  dialog = within(screen.getByRole("dialog", { name: "Move Here · F-03" }));
  choose(dialog, "Item", "Foam · FOA");
  choose(dialog, "From", "Workshop · F-09 · 3 pieces");
  await act(async () => fireEvent.submit(dialog.getByRole("combobox", { name: "Item" }).closest("form")!));
  expect(onTransfer).toHaveBeenLastCalledWith({
    stockItemId: "foam",
    fromStorageLocationId: "far",
    toStorageLocationId: "here",
    quantity: 3,
  });
  expect(screen.getByText("3 pieces")).toBeTruthy();
  expect(screen.getByText("2 pieces")).toBeTruthy();
});

test("takes a refused move back, refuses an unfinished one, and cancels", async () => {
  render(card({ onTransfer: vi.fn(async () => ({ reason: "stock-short" })), warehouseName: undefined }));
  fireEvent.click(screen.getAllByRole("button", { name: "Move Here" })[0]!);
  const dialog = within(screen.getByRole("dialog", { name: "Move Here · F-03" }));
  fireEvent.submit(dialog.getByRole("combobox", { name: "Item" }).closest("form")!);
  choose(dialog, "Item", "Foam · FOA");
  choose(dialog, "From", "workshop · F-09 · 3 pieces");
  await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Move Here" })));
  expect((await screen.findAllByText("There isn't that much there.")).length).toBeGreaterThan(0);
  expect(screen.queryByText("Foam")).toBeNull();
  // Refused: the form stays open as chosen, the refusal on the quantity.
  expect(dialog.getByRole("combobox", { name: "Item" }).textContent).toContain("Foam · FOA");
  const quantity = dialog.getByRole("spinbutton", { name: "Quantity" }) as HTMLInputElement;
  expect(quantity.value).toBe("3.000");
  expect(quantity.getAttribute("aria-invalid")).toBe("true");
  fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
  fireEvent.click(screen.getAllByRole("button", { name: "Move Here" })[0]!);
  fireEvent.click(
    within(screen.getByRole("dialog", { name: "Move Here · F-03" })).getByRole("button", { name: "Cancel" }),
  );
});

test("says when nothing is here or elsewhere, and has no Move Here without a transfer", () => {
  render(card({ location: { ...location, items: [] }, stockItems: [], locale: "pt" }));
  expect(screen.getByText("Nada Aqui")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Mover para Aqui" }));
  expect(screen.getByText("Não há stock noutro sítio para mover para aqui.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
  cleanup();
  render(card({ onTransfer: undefined }));
  expect(screen.queryByRole("button", { name: "Move Here" })).toBeNull();
  cleanup();
  render(card({ stockItems: undefined }));
  expect(screen.queryByRole("button", { name: "Move Here" })).toBeNull();
});

test("a refused move not about the quantity, or one that failed, keeps the form open with nothing marked", async () => {
  const onTransfer = vi.fn(async (): Promise<{ reason: string } | null> => ({ reason: "storage-location-missing" }));
  render(card({ onTransfer }));
  fireEvent.click(screen.getAllByRole("button", { name: "Move Here" })[0]!);
  const dialog = within(screen.getByRole("dialog", { name: "Move Here · F-03" }));
  choose(dialog, "Item", "Foam · FOA");
  choose(dialog, "From", "Workshop · F-09 · 3 pieces");
  await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Move Here" })));
  expect(dialog.getByRole("spinbutton", { name: "Quantity" }).getAttribute("aria-invalid")).toBeNull();
  onTransfer.mockImplementation(async () => {
    throw new Error("offline");
  });
  await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Move Here" })));
  expect(dialog.getByRole("spinbutton", { name: "Quantity" }).getAttribute("aria-invalid")).toBeNull();
  expect(dialog.getByRole("combobox", { name: "Item" }).textContent).toContain("Foam · FOA");
});
