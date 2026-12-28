// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ArrivalForm } from "@sharadox/stock-web-library/arrival-form";
import type { ArrivalFormProperties } from "@sharadox/stock-web-library/arrival-form/type";
import type { SupplierOrderLine } from "@sharadox/stock-web-library/stock/type";

afterEach(cleanup);

const line = (id: string, stockItemId: string, quantity: number, arrivedQuantity: number): SupplierOrderLine => ({
  id,
  supplierOrderId: "o1",
  stockItemId,
  quantity,
  unitCost: { amount: 100, currency: "EUR" },
  arrivedQuantity,
  state: arrivedQuantity === 0 ? "pending" : arrivedQuantity < quantity ? "partly-arrived" : "arrived",
  arrivals: [],
});
const locations = [
  { id: "l1", warehouseId: "w1", warehouseIdentifier: "workshop", code: "F-01", position: 0, labelCode: "AAAAAAAA" },
  { id: "l2", warehouseId: "w1", warehouseIdentifier: "workshop", code: "F-03", position: 1, labelCode: "7K3M9QXZ" },
];
const form = (properties: Partial<ArrivalFormProperties>) => (
  <ArrivalForm
    locale="en"
    lines={[line("a", "linen", 10, 4), line("b", "foam", 2, 0), line("c", "linen", 1, 1)]}
    stockItems={[
      { id: "linen", name: "Linen", unit: "meter" },
      { id: "foam", name: "Foam", unit: "piece" },
    ]}
    locations={locations}
    warehouseName={(identifier) => (identifier === "workshop" ? "Workshop" : identifier)}
    onSubmit={vi.fn()}
    onCancel={vi.fn()}
    {...properties}
  />
);
const choose = (label: string, option: string) => {
  fireEvent.click(screen.getByRole("combobox", { name: label }));
  fireEvent.click(screen.getByRole("option", { name: option }));
};

test("records what a line still waits for, at a chosen location", () => {
  const onSubmit = vi.fn();
  render(form({ onSubmit }));
  expect(screen.queryByRole("option", { name: /Linen · 0 m/ })).toBeNull();
  const record = screen.getByRole("button", { name: "Record" }) as HTMLButtonElement;
  expect(record.disabled).toBe(true);
  choose("Put In", "Workshop · F-01");
  fireEvent.click(record);
  expect(onSubmit).toHaveBeenCalledWith({ supplierOrderLineId: "a", quantity: 6, storageLocationId: "l1" });
  choose("What Arrived", "Foam · 2 pieces waiting");
  fireEvent.click(record);
  expect(onSubmit).toHaveBeenLastCalledWith({ supplierOrderLineId: "b", quantity: 2, storageLocationId: "l1" });
});

test("finds the location from its scanned or typed label, and says when the label isn't one of these", async () => {
  const onSubmit = vi.fn();
  render(form({ onSubmit, warehouseName: undefined }));
  const scan = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Scan the Location" }));
    await screen.findByRole("textbox", { name: "Code" });
  };
  await scan();
  fireEvent.change(screen.getByRole("textbox", { name: "Code" }), {
    target: { value: "https://platform.example.com/s/7K3M9QXZ" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  expect(screen.getByText("Location found.")).toBeTruthy();
  expect(screen.getByRole("combobox", { name: "Put In" }).textContent).toContain("workshop · F-03");
  await scan();
  fireEvent.change(screen.getByRole("textbox", { name: "Code" }), { target: { value: "ZZZZZZZZ" } });
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  expect(screen.getByText("That label isn't one of this stock's.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Record" }));
  expect(onSubmit).toHaveBeenCalledWith({ supplierOrderLineId: "a", quantity: 6, storageLocationId: "l2" });
});

test("cancels, refuses an empty quantity, and says when nothing waits", () => {
  const onCancel = vi.fn();
  const onSubmit = vi.fn();
  render(form({ onCancel, onSubmit, stockItems: [] }));
  fireEvent.change(screen.getByRole("spinbutton", { name: "Quantity" }), { target: { value: "" } });
  fireEvent.blur(screen.getByRole("spinbutton", { name: "Quantity" }));
  fireEvent.submit(screen.getByRole("combobox", { name: "What Arrived" }).closest("form")!);
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onCancel).toHaveBeenCalled();
  cleanup();
  render(form({ lines: [line("c", "linen", 1, 1)], locale: "pt" }));
  expect(screen.getByText("Não há nada à espera de chegar.")).toBeTruthy();
});
