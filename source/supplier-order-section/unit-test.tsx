// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { SupplierOrderSection } from "@sharadox/stock-web-library/supplier-order-section";
import type { SupplierOrderSectionProperties } from "@sharadox/stock-web-library/supplier-order-section/type";
import type { SupplierOrder, SupplierOrderLine } from "@sharadox/stock-web-library/stock/type";

afterEach(cleanup);

const money = (amount: number) => ({ amount, currency: "EUR" });
const line = (id: string, stockItemId: string, quantity: number, arrivedQuantity = 0): SupplierOrderLine => ({
  id,
  supplierOrderId: "o",
  stockItemId,
  quantity,
  unitCost: money(1250),
  arrivedQuantity,
  state: arrivedQuantity === 0 ? "pending" : arrivedQuantity < quantity ? "partly-arrived" : "arrived",
  arrivals: [],
});
const order = (
  id: string,
  state: SupplierOrder["state"],
  lines: SupplierOrderLine[],
  extra: Partial<SupplierOrder> = {},
): SupplierOrder => ({
  id,
  number: `PO-2026-000${id}`,
  supplierPartyId: "p1",
  state,
  reference: null,
  expectedOn: null,
  lines,
  total: money(1250 * lines.length),
  placedAt: null,
  canceledAt: null,
  createdAt: new Date(),
  ...extra,
});
const orders = [
  order("1", "draft", [line("a", "linen", 10)]),
  order("2", "placed", [line("b", "linen", 10), line("c", "foam", 2)], {
    reference: "ABC-9",
    expectedOn: "2026-12-30",
  }),
  order("3", "partly-arrived", [line("d", "linen", 5, 2)]),
  order("4", "arrived", [line("e", "zip", 1, 1)]),
];
const locations = [
  { id: "l1", warehouseId: "w1", warehouseIdentifier: "workshop", code: "F-01", position: 0, labelCode: "AAAAAAAA" },
];

const section = (properties: Partial<SupplierOrderSectionProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <SupplierOrderSection
      locale="en"
      orders={orders}
      supplierName={() => "Têxteis Lda"}
      stockItems={[
        { id: "linen", name: "Linen", unit: "meter" },
        { id: "foam", name: "Foam", unit: "piece" },
      ]}
      locations={locations}
      onPlace={vi.fn(async () => null)}
      onCancel={vi.fn(async () => null)}
      onRecordArrival={vi.fn(async () => null)}
      {...properties}
    />
  </ToastProvider>
);
const card = (number: string) => within(screen.getByRole("heading", { name: number }).closest("div")!.parentElement!);
const tab = (name: RegExp) => fireEvent.click(screen.getByRole("tab", { name }));

test("groups the orders by state in tabs, arriving first, with their lines, arrivals and totals", () => {
  render(section({}));
  expect(screen.getByRole("tab", { selected: true }).textContent).toContain("Arriving");
  const placed = card("PO-2026-0002");
  expect(placed.getByText("Têxteis Lda · Supplier's Reference: ABC-9 · Expected: 30 December 2026")).toBeTruthy();
  expect(placed.getByText("Placed")).toBeTruthy();
  expect(placed.getByText("10 m · €12.50")).toBeTruthy();
  expect(placed.getByText("2 pieces · €12.50")).toBeTruthy();
  expect(placed.getByText("€25.00")).toBeTruthy();
  expect(card("PO-2026-0003").getByText("Arrived 2 m")).toBeTruthy();
  tab(/Arrived/);
  expect(card("PO-2026-0004").getByText("zip")).toBeTruthy();
  expect(card("PO-2026-0004").queryByRole("button")).toBeNull();
  tab(/Canceled/);
  expect(screen.getAllByText("No Supplier Orders").length).toBeGreaterThan(0);
});

test("places a draft and cancels a placed order at once, after asking", async () => {
  const onPlace = vi.fn(async () => null);
  const onCancel = vi.fn(async () => null);
  render(section({ onPlace, onCancel }));
  tab(/Drafts/);
  await act(async () => fireEvent.click(card("PO-2026-0001").getByRole("button", { name: "Place Order" })));
  expect(onPlace).toHaveBeenCalledWith("1");
  tab(/Arriving/);
  expect(card("PO-2026-0001").getByText("Placed")).toBeTruthy();
  fireEvent.click(card("PO-2026-0002").getByRole("button", { name: "Cancel Order" }));
  const dialog = within(screen.getByRole("dialog", { name: "Cancel Order · PO-2026-0002" }));
  fireEvent.click(dialog.getByRole("button", { name: "Keep Order" }));
  expect(onCancel).not.toHaveBeenCalled();
  fireEvent.click(card("PO-2026-0002").getByRole("button", { name: "Cancel Order" }));
  await act(async () =>
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Cancel Order · PO-2026-0002" })).getByRole("button", {
        name: "Cancel Order",
      }),
    ),
  );
  expect(onCancel).toHaveBeenCalledWith("2");
  tab(/Canceled/);
  expect(card("PO-2026-0002").getByText("Canceled")).toBeTruthy();
});

test("records an arrival at once, adding up to arrived, and takes a refused one back", async () => {
  const onRecordArrival = vi.fn(async () => null);
  const { unmount } = render(section({ onRecordArrival }));
  fireEvent.click(card("PO-2026-0003").getByRole("button", { name: "Record Arrival" }));
  const dialog = within(screen.getByRole("dialog", { name: "Record an Arrival · PO-2026-0003" }));
  fireEvent.click(dialog.getByRole("combobox", { name: "Put In" }));
  fireEvent.click(dialog.getByRole("option", { name: "workshop · F-01" }));
  fireEvent.change(dialog.getByRole("spinbutton", { name: "Quantity" }), { target: { value: "1" } });
  fireEvent.blur(dialog.getByRole("spinbutton", { name: "Quantity" }));
  await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Record" })));
  expect(onRecordArrival).toHaveBeenCalledWith({ supplierOrderLineId: "d", quantity: 1, storageLocationId: "l1" });
  expect(card("PO-2026-0003").getByText("Arrived 3 m")).toBeTruthy();
  fireEvent.click(card("PO-2026-0003").getByRole("button", { name: "Record Arrival" }));
  const rest = within(screen.getByRole("dialog", { name: "Record an Arrival · PO-2026-0003" }));
  fireEvent.click(rest.getByRole("combobox", { name: "Put In" }));
  fireEvent.click(rest.getByRole("option", { name: "workshop · F-01" }));
  await act(async () => fireEvent.click(rest.getByRole("button", { name: "Record" })));
  expect(onRecordArrival).toHaveBeenLastCalledWith({ supplierOrderLineId: "d", quantity: 2, storageLocationId: "l1" });
  tab(/Arrived/);
  expect(card("PO-2026-0003").getByText("Arrived 5 m")).toBeTruthy();
  unmount();

  render(section({ onRecordArrival: vi.fn(async () => ({ reason: "arrival-too-much" })) }));
  fireEvent.click(card("PO-2026-0002").getByRole("button", { name: "Record Arrival" }));
  const again = within(screen.getByRole("dialog", { name: "Record an Arrival · PO-2026-0002" }));
  fireEvent.click(again.getByRole("combobox", { name: "What Arrived" }));
  fireEvent.click(again.getByRole("option", { name: "Foam · 2 pieces waiting" }));
  fireEvent.click(again.getByRole("combobox", { name: "Put In" }));
  fireEvent.click(again.getByRole("option", { name: "workshop · F-01" }));
  await act(async () => fireEvent.click(again.getByRole("button", { name: "Record" })));
  expect(await screen.findByText("That's more than the line still waits for.")).toBeTruthy();
  expect(card("PO-2026-0002").getByText("Placed")).toBeTruthy();
  fireEvent.click(card("PO-2026-0002").getByRole("button", { name: "Record Arrival" }));
  fireEvent.click(
    within(screen.getByRole("dialog", { name: "Record an Arrival · PO-2026-0002" })).getByRole("button", {
      name: "Cancel",
    }),
  );
  const close = (name: string) =>
    fireEvent.click(within(screen.getByRole("dialog", { name })).getByRole("button", { name: "Close" }));
  fireEvent.click(card("PO-2026-0002").getByRole("button", { name: "Record Arrival" }));
  close("Record an Arrival · PO-2026-0002");
  fireEvent.click(card("PO-2026-0002").getByRole("button", { name: "Cancel Order" }));
  close("Cancel Order · PO-2026-0002");
});

test("shows a skeleton while the orders are on their way, and unknown items by id", async () => {
  render(section({ orders: new Promise(() => {}) }));
  expect(screen.getByRole("heading", { name: "Supplier Orders" })).toBeTruthy();
  expect(screen.queryByRole("tab")).toBeNull();
  cleanup();
  await act(async () => render(section({ orders: Promise.resolve(orders), stockItems: [], locale: "pt" })));
  expect(screen.getByRole("tab", { selected: true }).textContent).toContain("A Chegar");
  expect(card("PO-2026-0002").getAllByText("linen").length).toBeGreaterThan(0);
});
