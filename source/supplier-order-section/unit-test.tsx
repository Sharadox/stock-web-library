// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Section } from "@sharadox/interface-web-library/section";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { SupplierOrderSection } from "@sharadox/stock-web-library/supplier-order-section";
import type { SupplierOrderSectionProperties } from "@sharadox/stock-web-library/supplier-order-section/type";
import type { SupplierOrder, SupplierOrderLine } from "@sharadox/stock-web-library/stock/type";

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

test("no card around the orders' cards: New Supplier Order in the section heading's row; Cancel Order is secondary", async () => {
  await act(async () =>
    render(section({ onCancel: vi.fn(async () => null), suppliers: [], onCreate: vi.fn(async () => null) })),
  );
  tab(/Arriving/);
  const head = screen.getByRole("heading", { level: 2, name: "Supplier Orders" }).closest("header")!;
  expect(head.contains(screen.getByRole("button", { name: "New Supplier Order" }))).toBe(true);
  for (const card of document.querySelectorAll("[data-card]"))
    expect(card.parentElement!.closest("[data-card]")).toBeNull();
  const places = [...document.querySelectorAll("[data-action-place]")].map((card) =>
    card.getAttribute("data-action-place"),
  );
  expect(new Set(places)).toEqual(new Set(["head"]));
  const cancels = screen.getAllByRole("button", { name: "Cancel Order" });
  expect(cancels.map((button) => button.getAttribute("data-look"))).toEqual(cancels.map(() => "secondary"));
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
  expect((await screen.findAllByText("That's more than the line still waits for.")).length).toBeGreaterThan(0);
  expect(card("PO-2026-0002").getByText("Placed")).toBeTruthy();
  // Refused: the form stays open as chosen, the refusal on the quantity.
  expect(again.getByRole("combobox", { name: "What Arrived" }).textContent).toContain("Foam");
  expect(again.getByRole("spinbutton", { name: "Quantity" }).getAttribute("aria-invalid")).toBe("true");
  fireEvent.click(again.getByRole("button", { name: "Cancel" }));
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

const suppliers = [
  { id: "p1", name: "Têxteis Lda" },
  { id: "p2", name: "Espumas SA" },
];
const priced = [
  {
    id: "linen",
    name: "Linen",
    unit: "meter" as const,
    suppliers: [{ supplierPartyId: "p1", reference: "TX", unitCost: money(1250) }],
  },
  { id: "foam", name: "Foam", unit: "piece" as const },
];
const choose = (scope: ReturnType<typeof within>, field: string, option: string) => {
  fireEvent.click(scope.getByRole("combobox", { name: field }));
  fireEvent.click(scope.getByRole("option", { name: option }));
};
const type = (field: HTMLElement, value: string) => {
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};

test("makes a new supplier order: a supplier, lines of items with quantities, saved as a draft or placed at once", async () => {
  const onCreate = vi.fn(async () => null);
  render(section({ suppliers, stockItems: priced, onCreate }));
  fireEvent.click(screen.getByRole("button", { name: "New Supplier Order" }));
  let form = within(screen.getByRole("dialog", { name: "New Supplier Order" }));
  expect((form.getByRole("button", { name: "Save as Draft" }) as HTMLButtonElement).disabled).toBe(true);
  choose(form, "Supplier", "Têxteis Lda");
  fireEvent.click(form.getByRole("button", { name: "Add Line" }));
  choose(form, "Item · Line 1", "Linen");
  // The supplier's price for the item comes in by itself.
  expect((form.getByRole("spinbutton", { name: "Unit Cost · Line 1" }) as HTMLInputElement).value).toBe("12.50");
  type(form.getByRole("spinbutton", { name: "Quantity · Line 1" }), "30");
  fireEvent.click(form.getByRole("button", { name: "Add Line" }));
  choose(form, "Item · Line 2", "Foam");
  type(form.getByRole("spinbutton", { name: "Quantity · Line 2" }), "4");
  type(form.getByRole("spinbutton", { name: "Unit Cost · Line 2" }), "3");
  fireEvent.click(form.getByRole("button", { name: "Add Line" }));
  fireEvent.click(form.getByRole("button", { name: "Remove · Line 3" }));
  fireEvent.change(form.getByRole("textbox", { name: "Supplier's Reference" }), { target: { value: " R-7 " } });
  await act(async () => fireEvent.click(form.getByRole("button", { name: "Save as Draft" })));
  expect(onCreate).toHaveBeenCalledWith({
    supplierPartyId: "p1",
    reference: "R-7",
    lines: [
      { stockItemId: "linen", quantity: 30, unitCostAmount: 1250 },
      { stockItemId: "foam", quantity: 4, unitCostAmount: 300 },
    ],
    place: false,
  });
  expect(screen.queryByRole("button", { name: "Save as Draft" })).toBeNull();
  tab(/Drafts/);
  expect(screen.getByRole("tab", { name: /Drafts/ }).textContent).toContain("2");
  expect(card("New Order").getByText("€387.00")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "New Supplier Order" }));
  form = within(screen.getByRole("dialog", { name: "New Supplier Order" }));
  choose(form, "Supplier", "Espumas SA");
  fireEvent.click(form.getByRole("button", { name: "Add Line" }));
  choose(form, "Item · Line 1", "Foam");
  type(form.getByRole("spinbutton", { name: "Quantity · Line 1" }), "2");
  type(form.getByRole("spinbutton", { name: "Unit Cost · Line 1" }), "5");
  await act(async () => fireEvent.click(form.getByRole("button", { name: "Place Order" })));
  expect(onCreate).toHaveBeenLastCalledWith({
    supplierPartyId: "p2",
    lines: [{ stockItemId: "foam", quantity: 2, unitCostAmount: 500 }],
    place: true,
  });
  tab(/Arriving/);
  expect(screen.getAllByRole("heading", { name: "New Order" }).length).toBe(1);
});

test("a refused new order goes, the form closes on Cancel, and a draft's lines are edited", async () => {
  const onCreate = vi.fn(async () => ({ reason: "lines-invalid" }));
  const onUpdate = vi.fn(async () => null);
  render(section({ suppliers, stockItems: priced, onCreate, onUpdate, locale: "pt" }));
  fireEvent.click(screen.getByRole("button", { name: "Nova Encomenda a Fornecedor" }));
  let form = within(screen.getByRole("dialog", { name: "Nova Encomenda a Fornecedor" }));
  choose(form, "Fornecedor", "Têxteis Lda");
  fireEvent.click(form.getByRole("button", { name: "Adicionar Linha" }));
  choose(form, "Artigo · Linha 1", "Foam");
  type(form.getByRole("spinbutton", { name: "Quantidade · Linha 1" }), "1");
  type(form.getByRole("spinbutton", { name: "Custo Unitário · Linha 1" }), "1");
  await act(async () => fireEvent.click(form.getByRole("button", { name: "Guardar como Rascunho" })));
  expect(onCreate).toHaveBeenCalled();
  // Refused: the form stays open as typed (the notification says why), and the order shown at once goes.
  expect((form.getByRole("spinbutton", { name: "Quantidade · Linha 1" }) as HTMLInputElement).value).toBe("1,000");
  expect(form.getByRole("combobox", { name: "Fornecedor" }).textContent).toContain("Têxteis Lda");
  fireEvent.click(form.getByRole("button", { name: "Cancelar" }));
  tab(/Rascunhos/);
  expect(screen.queryByRole("heading", { name: "Nova Encomenda" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Nova Encomenda a Fornecedor" }));
  form = within(screen.getByRole("dialog", { name: "Nova Encomenda a Fornecedor" }));
  fireEvent.click(form.getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("button", { name: "Guardar como Rascunho" })).toBeNull();

  fireEvent.click(card("PO-2026-0001").getByRole("button", { name: "Editar" }));
  const edit = within(screen.getByRole("dialog", { name: "Editar Encomenda · PO-2026-0001" }));
  expect(edit.queryByRole("combobox", { name: "Fornecedor" })).toBeNull();
  expect((edit.getByRole("spinbutton", { name: "Quantidade · Linha 1" }) as HTMLInputElement).value).toBe("10,000");
  type(edit.getByRole("spinbutton", { name: "Quantidade · Linha 1" }), "12");
  await act(async () => fireEvent.click(edit.getByRole("button", { name: "Guardar" })));
  expect(onUpdate).toHaveBeenCalledWith({
    supplierOrderId: "1",
    reference: null,
    lines: [{ stockItemId: "linen", quantity: 12, unitCostAmount: 1250 }],
  });
  expect(card("PO-2026-0001").getByText("12 m · 12,50 €")).toBeTruthy();
});

test("a new order goes once the page reads the orders again, and the form closes with Close", async () => {
  const onUpdate = vi.fn(async () => null);
  const { rerender } = render(section({ suppliers, stockItems: priced, onCreate: vi.fn(async () => null) }));
  fireEvent.click(screen.getByRole("button", { name: "New Supplier Order" }));
  const form = within(screen.getByRole("dialog", { name: "New Supplier Order" }));
  choose(form, "Supplier", "Espumas SA");
  fireEvent.click(form.getByRole("button", { name: "Add Line" }));
  choose(form, "Item · Line 1", "Linen");
  type(form.getByRole("spinbutton", { name: "Quantity · Line 1" }), "1");
  type(form.getByRole("spinbutton", { name: "Unit Cost · Line 1" }), "2");
  await act(async () => fireEvent.click(form.getByRole("button", { name: "Save as Draft" })));
  tab(/Drafts/);
  expect(screen.getByRole("heading", { name: "New Order" })).toBeTruthy();
  rerender(section({ suppliers, stockItems: priced, orders: [...orders] }));
  expect(screen.queryByRole("heading", { name: "New Order" })).toBeNull();
  // Without suppliers, a draft is still edited; Close closes its form.
  rerender(section({ onUpdate }));
  tab(/Drafts/);
  fireEvent.click(card("PO-2026-0001").getByRole("button", { name: "Edit" }));
  fireEvent.click(
    within(screen.getByRole("dialog", { name: "Edit Order · PO-2026-0001" })).getByRole("button", { name: "Close" }),
  );
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
});

test("has no New Supplier Order or Edit without their actions", () => {
  render(section({ suppliers }));
  expect(screen.queryByRole("button", { name: "New Supplier Order" })).toBeNull();
  tab(/Drafts/);
  expect(card("PO-2026-0001").queryByRole("button", { name: "Edit" })).toBeNull();
});

test("a refused edit keeps its form open as typed, the reference's refusal on its field, until it is saved", async () => {
  const onUpdate = vi.fn(async () => ({ reason: "reference-invalid" }) as { reason: string } | null);
  render(section({ onUpdate }));
  tab(/Drafts/);
  fireEvent.click(card("PO-2026-0001").getByRole("button", { name: "Edit" }));
  const edit = within(screen.getByRole("dialog", { name: "Edit Order · PO-2026-0001" }));
  fireEvent.change(edit.getByRole("textbox", { name: "Supplier's Reference" }), { target: { value: "R-9" } });
  type(edit.getByRole("spinbutton", { name: "Quantity · Line 1" }), "12");
  await act(async () => fireEvent.click(edit.getByRole("button", { name: "Save" })));
  const reference = edit.getByRole("textbox", { name: "Supplier's Reference" }) as HTMLInputElement;
  expect(reference.value).toBe("R-9");
  expect(reference.getAttribute("aria-invalid")).toBe("true");
  expect((edit.getByRole("spinbutton", { name: "Quantity · Line 1" }) as HTMLInputElement).value).toBe("12.000");
  expect(card("PO-2026-0001").getByText("10 m · €12.50")).toBeTruthy();
  onUpdate.mockImplementation(async () => null);
  await act(async () => fireEvent.click(edit.getByRole("button", { name: "Save" })));
  expect(screen.queryByRole("textbox", { name: "Supplier's Reference" })).toBeNull();
  expect(card("PO-2026-0001").getByText("12 m · €12.50")).toBeTruthy();
});

test("an arrival refused for something else, or that failed, keeps its form open with nothing marked", async () => {
  const onRecordArrival = vi.fn(async (): Promise<{ reason: string } | null> => ({ reason: "supplier-order-missing" }));
  render(section({ onRecordArrival }));
  fireEvent.click(card("PO-2026-0003").getByRole("button", { name: "Record Arrival" }));
  const dialog = within(screen.getByRole("dialog", { name: "Record an Arrival · PO-2026-0003" }));
  fireEvent.click(dialog.getByRole("combobox", { name: "Put In" }));
  fireEvent.click(dialog.getByRole("option", { name: "workshop · F-01" }));
  await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Record" })));
  expect(dialog.getByRole("spinbutton", { name: "Quantity" }).getAttribute("aria-invalid")).toBeNull();
  onRecordArrival.mockImplementation(async () => {
    throw new Error("offline");
  });
  await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Record" })));
  expect(dialog.getByRole("spinbutton", { name: "Quantity" }).getAttribute("aria-invalid")).toBeNull();
  expect(screen.getByRole("dialog", { name: "Record an Arrival · PO-2026-0003" })).toBeTruthy();
});

test("hideTitle: under a page section that names it, New Supplier Order goes to that section's heading row", async () => {
  await act(async () =>
    render(
      <Section title="Supplier Orders" description="What the company ordered.">
        {section({ hideTitle: true, suppliers: [], onCreate: vi.fn(async () => null) })}
      </Section>,
    ),
  );
  expect(screen.getAllByRole("heading", { name: "Supplier Orders" })).toHaveLength(1);
  const head = screen.getByRole("heading", { name: "Supplier Orders" }).closest("header")!;
  expect(head.contains(screen.getByRole("button", { name: "New Supplier Order" }))).toBe(true);
});
