// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Section } from "@sharadox/interface-web-library/section";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { StockItemSection } from "@sharadox/stock-web-library/stock-item-section";
import type { StockItemSectionProperties } from "@sharadox/stock-web-library/stock-item-section/type";
import type { StockItem } from "@sharadox/stock-web-library/stock/type";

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

const linen: StockItem = {
  id: "i1",
  name: "Linen",
  sku: "LIN",
  unit: "meter",
  minimum: 20,
  suppliers: [],
  level: {
    onHand: 12.5,
    reserved: 4,
    free: 8.5,
    places: [
      { storageLocationId: "l1", warehouseId: "w1", warehouseIdentifier: "workshop", code: "F-03", quantity: 12.5 },
    ],
  },
};
const foam: StockItem = {
  ...linen,
  id: "i2",
  name: "Foam",
  sku: "FOA",
  unit: "piece",
  minimum: null,
  level: { onHand: 0, reserved: 0, free: 0, places: [] },
};

const section = (properties: Partial<StockItemSectionProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <StockItemSection
      locale="en"
      items={[linen, foam]}
      warehouseName={(identifier) => (identifier === "workshop" ? "Workshop" : identifier)}
      onCreate={vi.fn(async () => null)}
      onUpdate={vi.fn(async () => null)}
      onDelete={vi.fn(async () => null)}
      {...properties}
    />
  </ToastProvider>
);
const table = () => within(screen.getByRole("table"));
const menu = (name: string) => fireEvent.click(table().getByRole("button", { name: `More · ${name}` }));

test("shows each item's stock on hand, reserved and free, below its minimum, and where it is", () => {
  render(section({}));
  expect(screen.getByRole("heading", { name: "Items" })).toBeTruthy();
  const row = table().getByText("Linen").closest("tr")!;
  expect(within(row).getByText("12.5 m", { selector: "td" })).toBeTruthy();
  expect(within(row).getByText("Below Minimum")).toBeTruthy();
  expect(within(row).getByText("Workshop · F-03")).toBeTruthy();
  const empty = table().getByText("Foam").closest("tr")!;
  expect(within(empty).getByText("None in Stock")).toBeTruthy();
  expect(within(empty).queryByText("Below Minimum")).toBeNull();
  expect(table().getAllByRole("row")[1]!.textContent).toContain("Foam");
  fireEvent.click(table().getByRole("button", { name: /Name/ }));
  expect(table().getAllByRole("row")[1]!.textContent).toContain("Linen");
  fireEvent.click(screen.getByRole("button", { name: "Add Item" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
});

test("the long columns (the name, where it is) wrap, so the table fits its card and nothing is cut", () => {
  render(section({}));
  const row = table().getByText("Linen").closest("tr")!;
  expect(within(row).getByText("Workshop · F-03").closest("td")!.hasAttribute("data-wrap")).toBe(true);
  expect(within(row).getByText("Linen").closest("td")!.hasAttribute("data-wrap")).toBe(true);
});

test("Add Item sits in its section heading's row, so the table keeps the card's whole width", async () => {
  await act(async () => render(section({})));
  const head = screen.getByRole("heading", { level: 2, name: "Items" }).closest("header")!;
  expect(head.contains(screen.getByRole("button", { name: "Add Item" }))).toBe(true);
  cleanup();
  await act(async () =>
    render(
      <Section title="Items" description="What the company stocks." level={2}>
        {section({ hideTitle: true })}
      </Section>,
    ),
  );
  expect(screen.getAllByRole("heading", { name: "Items" })).toHaveLength(1);
  const outer = screen.getByRole("heading", { name: "Items" }).closest("header")!;
  expect(outer.contains(screen.getByRole("button", { name: "Add Item" }))).toBe(true);
});

test("adds an item at once, then edits and deletes, each told to the server", async () => {
  const onCreate = vi.fn(async () => null);
  const onUpdate = vi.fn(async () => null);
  const onDelete = vi.fn(async () => null);
  render(section({ onCreate, onUpdate, onDelete }));
  fireEvent.click(screen.getByRole("button", { name: "Add Item" }));
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByRole("textbox", { name: "Name" }), { target: { value: " Velvet " } });
  fireEvent.change(dialog.getByRole("textbox", { name: "SKU" }), { target: { value: "VEL" } });
  fireEvent.click(dialog.getByRole("combobox", { name: "Unit" }));
  fireEvent.click(dialog.getByRole("option", { name: "Kilogram" }));
  await act(async () => fireEvent.submit(dialog.getByRole("textbox", { name: "Name" }).closest("form")!));
  expect(onCreate).toHaveBeenCalledWith({ name: "Velvet", sku: "VEL", unit: "kilogram", minimum: null });
  expect(table().getByText("Velvet")).toBeTruthy();
  menu("Linen");
  fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
  const edit = within(screen.getByRole("dialog"));
  expect((edit.getByRole("textbox", { name: "Name" }) as HTMLInputElement).value).toBe("Linen");
  fireEvent.change(edit.getByRole("textbox", { name: "Name" }), { target: { value: "Linen, Natural" } });
  await act(async () => fireEvent.submit(edit.getByRole("textbox", { name: "Name" }).closest("form")!));
  expect(onUpdate).toHaveBeenCalledWith({
    stockItemId: "i1",
    name: "Linen, Natural",
    sku: "LIN",
    unit: "meter",
    minimum: 20,
  });
  expect(table().getByText("Linen, Natural")).toBeTruthy();
  menu("Foam");
  await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "Delete" })));
  expect(onDelete).toHaveBeenCalledWith("i2");
  expect(table().queryByText("Foam")).toBeNull();
});

test("takes a refused edit back, closes the form on Cancel, and has no Delete without onDelete", async () => {
  const onUpdate = vi.fn(async () => ({ reason: "sku-taken" }));
  render(section({ onUpdate, onDelete: undefined, locale: "pt" }));
  fireEvent.click(table().getByRole("button", { name: "Mais · Linen" }));
  expect(screen.queryByRole("menuitem", { name: "Eliminar" })).toBeNull();
  fireEvent.click(screen.getByRole("menuitem", { name: "Editar" }));
  const edit = within(screen.getByRole("dialog"));
  fireEvent.change(edit.getByRole("textbox", { name: "Referência" }), { target: { value: "FOA" } });
  await act(async () => fireEvent.submit(edit.getByRole("textbox", { name: "Nome" }).closest("form")!));
  expect((await screen.findAllByText("Outro artigo tem essa referência.")).length).toBeGreaterThan(0);
  expect(table().getByText("LIN")).toBeTruthy();
  fireEvent.click(edit.getByRole("button", { name: "Cancelar" }));
  fireEvent.click(screen.getByRole("button", { name: "Adicionar Artigo" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("textbox", { name: "Nome" })).toBeNull();
});

test("shows skeleton rows and no Add while the items are on their way, then the empty state", async () => {
  render(section({ items: new Promise(() => {}) }));
  expect((screen.getByRole("button", { name: "Add Item" }) as HTMLButtonElement).disabled).toBe(true);
  cleanup();
  await act(async () => render(section({ items: Promise.resolve([]) })));
  expect(screen.getAllByText("No Items Yet").length).toBeGreaterThan(0);
});

test("hideTitle: under a section heading that already says it, the card has no title of its own", async () => {
  await act(async () => render(section({ hideTitle: true })));
  expect(screen.queryByRole("heading", { name: "Items" })).toBeNull();
});

// The sort select's value is the order the items are in, never its own label again ("Sort By" as label and value).
test("the items are by name, A to Z, and the sort select says so; Z to A turns them round", async () => {
  await act(async () => render(section({})));
  const sort = screen.getByRole("combobox", { name: "Sort By" });
  expect(sort.textContent).toBe("Name, Ascending");
  const names = () =>
    within(screen.getByRole("table"))
      .getAllByRole("row")
      .slice(1)
      .map((row) => row.querySelector("strong")!.textContent);
  const ascending = names();
  expect(ascending).toEqual(ascending.toSorted((one, other) => one!.localeCompare(other!)));
  fireEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "Name" }));
  expect(names()).toEqual(ascending.toReversed());
});

test("with suppliers to choose from, sets an item's supplier, its reference and unit cost, and keeps its others", async () => {
  const onUpdate = vi.fn(async () => null);
  const onCreate = vi.fn(async () => null);
  const priced: StockItem = {
    ...linen,
    suppliers: [
      { supplierPartyId: "p2", reference: "OLD", unitCost: { amount: 900, currency: "EUR" } },
      { supplierPartyId: "p3", reference: "KEEP", unitCost: { amount: 800, currency: "EUR" } },
    ],
  };
  render(
    section({
      items: [priced, foam],
      onUpdate,
      onCreate,
      suppliers: [
        { id: "p1", name: "Têxteis Lda" },
        { id: "p2", name: "Tecidos SA" },
        { id: "p3", name: "Espumas Lda" },
      ],
      currency: "EUR",
    }),
  );
  menu("Linen");
  fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
  const edit = within(screen.getByRole("dialog"));
  expect(edit.getByRole("combobox", { name: "Supplier" }).textContent).toContain("Tecidos SA");
  expect((edit.getByRole("textbox", { name: "Supplier's Reference" }) as HTMLInputElement).value).toBe("OLD");
  // Another of its suppliers chosen brings its own reference and price.
  fireEvent.click(edit.getByRole("combobox", { name: "Supplier" }));
  fireEvent.click(edit.getByRole("option", { name: "Espumas Lda" }));
  expect((edit.getByRole("textbox", { name: "Supplier's Reference" }) as HTMLInputElement).value).toBe("KEEP");
  expect((edit.getByRole("spinbutton", { name: "Unit Cost" }) as HTMLInputElement).value).toBe("8.00");
  fireEvent.click(edit.getByRole("combobox", { name: "Supplier" }));
  fireEvent.click(edit.getByRole("option", { name: "Têxteis Lda" }));
  fireEvent.change(edit.getByRole("textbox", { name: "Supplier's Reference" }), { target: { value: " TX-1 " } });
  const cost = edit.getByRole("spinbutton", { name: "Unit Cost" });
  fireEvent.change(cost, { target: { value: "12.5" } });
  fireEvent.blur(cost);
  await act(async () => fireEvent.submit(edit.getByRole("textbox", { name: "Name" }).closest("form")!));
  expect(onUpdate).toHaveBeenCalledWith({
    stockItemId: "i1",
    name: "Linen",
    sku: "LIN",
    unit: "meter",
    minimum: 20,
    suppliers: [
      { supplierPartyId: "p1", reference: "TX-1", unitCostAmount: 1250 },
      { supplierPartyId: "p3", reference: "KEEP", unitCostAmount: 800 },
    ],
  });
  // An item added without a supplier says so: no suppliers.
  fireEvent.click(screen.getByRole("button", { name: "Add Item" }));
  const add = within(screen.getByRole("dialog"));
  expect(add.getByRole("combobox", { name: "Supplier" }).textContent).toContain("No Supplier");
  fireEvent.change(add.getByRole("textbox", { name: "Name" }), { target: { value: "Zip" } });
  fireEvent.change(add.getByRole("textbox", { name: "SKU" }), { target: { value: "ZIP" } });
  await act(async () => fireEvent.submit(add.getByRole("textbox", { name: "Name" }).closest("form")!));
  expect(onCreate).toHaveBeenCalledWith({ name: "Zip", sku: "ZIP", unit: "meter", minimum: null, suppliers: [] });
});

test("an added item shows once: the page's own row takes over from the one shown at once", async () => {
  const onCreate = vi.fn(async () => null);
  const drawn = render(section({ onCreate }));
  fireEvent.click(screen.getByRole("button", { name: "Add Item" }));
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByRole("textbox", { name: "Name" }), { target: { value: "Velvet" } });
  fireEvent.change(dialog.getByRole("textbox", { name: "SKU" }), { target: { value: "VEL" } });
  await act(async () => fireEvent.submit(dialog.getByRole("textbox", { name: "Name" }).closest("form")!));
  expect(table().getAllByText("Velvet")).toHaveLength(1);
  // The page reads the items again: the server's row (its own id, the SKU as stored) replaces the one shown.
  const stored: StockItem = { ...foam, id: "i9", name: "Velvet", sku: "vel" };
  drawn.rerender(section({ onCreate, items: [linen, foam, stored] }));
  expect(table().getAllByText("Velvet")).toHaveLength(1);
  // And it is the server's: it can be deleted by its own id.
  const onDelete = vi.fn(async () => null);
  drawn.rerender(section({ onCreate, onDelete, items: [linen, foam, stored] }));
  menu("Velvet");
  await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "Delete" })));
  expect(onDelete).toHaveBeenCalledWith("i9");
});

test("with a supplier chosen and no Unit Cost yet, the field says it is needed, and Save waits for it", () => {
  render(section({ suppliers: [{ id: "p1", name: "Têxteis Lda" }], currency: "EUR" }));
  fireEvent.click(screen.getByRole("button", { name: "Add Item" }));
  const add = within(screen.getByRole("dialog"));
  expect(add.queryByRole("alert")).toBeNull();
  fireEvent.click(add.getByRole("combobox", { name: "Supplier" }));
  fireEvent.click(add.getByRole("option", { name: "Têxteis Lda" }));
  const save = add.getByRole("button", { name: "Save" }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  expect(add.getByRole("alert").textContent).toBe("Enter the unit cost to save this supplier's price.");
  expect(add.getByRole("spinbutton", { name: "Unit Cost" }).getAttribute("aria-invalid")).toBe("true");
  fireEvent.change(add.getByRole("spinbutton", { name: "Unit Cost" }), { target: { value: "4" } });
  fireEvent.blur(add.getByRole("spinbutton", { name: "Unit Cost" }));
  expect(add.queryByRole("alert")).toBeNull();
  expect(save.disabled).toBe(false);
});

test("a refused add keeps the form open as typed, the refusal on its field, and the item shown at once goes", async () => {
  let answer: (value: { reason: string } | null) => void = () => {};
  const onCreate = vi.fn(() => new Promise<{ reason: string } | null>((resolve) => (answer = resolve)));
  render(section({ onCreate, suppliers: [{ id: "p1", name: "Têxteis Lda" }], currency: "EUR" }));
  fireEvent.click(screen.getByRole("button", { name: "Add Item" }));
  const add = within(screen.getByRole("dialog"));
  fireEvent.change(add.getByRole("textbox", { name: "Name" }), { target: { value: "Velvet" } });
  fireEvent.change(add.getByRole("textbox", { name: "SKU" }), { target: { value: "VEL" } });
  fireEvent.click(add.getByRole("combobox", { name: "Supplier" }));
  fireEvent.click(add.getByRole("option", { name: "Têxteis Lda" }));
  fireEvent.change(add.getByRole("textbox", { name: "Supplier's Reference" }), { target: { value: "VL" } });
  fireEvent.change(add.getByRole("spinbutton", { name: "Unit Cost" }), { target: { value: "24.5" } });
  fireEvent.blur(add.getByRole("spinbutton", { name: "Unit Cost" }));
  await act(async () => fireEvent.submit(add.getByRole("textbox", { name: "Name" }).closest("form")!));
  // While the server answers, the item shows at once and the form waits, open, Save showing its loader.
  expect(table().getByText("Velvet")).toBeTruthy();
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect((add.getByRole("textbox", { name: "Name" }) as HTMLInputElement).disabled).toBe(true);
  await act(async () => answer({ reason: "reference-invalid" }));
  // Refused: the form is still open with everything typed, and the field says why.
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect((add.getByRole("textbox", { name: "Name" }) as HTMLInputElement).value).toBe("Velvet");
  expect((add.getByRole("textbox", { name: "SKU" }) as HTMLInputElement).value).toBe("VEL");
  const reference = add.getByRole("textbox", { name: "Supplier's Reference" }) as HTMLInputElement;
  expect(reference.value).toBe("VL");
  expect(reference.getAttribute("aria-invalid")).toBe("true");
  // The field's refusal in the form (the notification shows in the dialog too, above it, outside the form).
  const form = within(reference.closest("form")!);
  expect(form.getByRole("alert").textContent).toBe("A reference has up to 100 characters.");
  expect(table().queryByText("Velvet")).toBeNull();
  // Sent again and done: the form closes.
  fireEvent.change(reference, { target: { value: "" } });
  await act(async () => fireEvent.submit(reference.closest("form")!));
  expect(onCreate).toHaveBeenLastCalledWith({
    name: "Velvet",
    sku: "VEL",
    unit: "meter",
    minimum: null,
    suppliers: [{ supplierPartyId: "p1", reference: "", unitCostAmount: 2450 }],
  });
  expect(form.queryByRole("alert")).toBeNull();
  await act(async () => answer(null));
  expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
});

test("a refused edit keeps the form open as typed, with the refusal on its field", async () => {
  const onUpdate = vi.fn(async () => ({ reason: "sku-taken" }));
  render(section({ onUpdate }));
  menu("Linen");
  fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
  const edit = within(screen.getByRole("dialog"));
  fireEvent.change(edit.getByRole("textbox", { name: "SKU" }), { target: { value: "FOA" } });
  await act(async () => fireEvent.submit(edit.getByRole("textbox", { name: "Name" }).closest("form")!));
  const sku = edit.getByRole("textbox", { name: "SKU" }) as HTMLInputElement;
  expect(sku.value).toBe("FOA");
  expect(sku.getAttribute("aria-invalid")).toBe("true");
  expect(table().getByText("LIN")).toBeTruthy();
  // A refusal no field explains (or a failure) keeps the form open too, with nothing marked.
  onUpdate.mockImplementation(async () => ({ reason: "stock-item-missing" }));
  await act(async () => fireEvent.submit(sku.closest("form")!));
  expect(sku.getAttribute("aria-invalid")).toBeNull();
  expect(screen.getByRole("dialog")).toBeTruthy();
});

test("a supplier without a reference edits as an empty field, and an emptied one shows as none", async () => {
  const onUpdate = vi.fn(async () => null);
  const unnamed: StockItem = {
    ...linen,
    suppliers: [
      { supplierPartyId: "p1", reference: "TX", unitCost: { amount: 900, currency: "EUR" } },
      { supplierPartyId: "p2", reference: null, unitCost: { amount: 800, currency: "EUR" } },
    ],
  };
  render(
    section({
      items: [unnamed],
      onUpdate,
      suppliers: [
        { id: "p1", name: "Têxteis Lda" },
        { id: "p2", name: "Tecidos SA" },
      ],
    }),
  );
  menu("Linen");
  fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
  const edit = within(screen.getByRole("dialog"));
  fireEvent.change(edit.getByRole("textbox", { name: "Supplier's Reference" }), { target: { value: "" } });
  await act(async () => fireEvent.submit(edit.getByRole("textbox", { name: "Name" }).closest("form")!));
  expect(onUpdate).toHaveBeenCalledWith(
    expect.objectContaining({
      suppliers: [
        { supplierPartyId: "p1", reference: "", unitCostAmount: 900 },
        { supplierPartyId: "p2", reference: "", unitCostAmount: 800 },
      ],
    }),
  );
  menu("Linen");
  fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
  const again = within(screen.getByRole("dialog"));
  expect((again.getByRole("textbox", { name: "Supplier's Reference" }) as HTMLInputElement).value).toBe("");
  fireEvent.click(again.getByRole("combobox", { name: "Supplier" }));
  fireEvent.click(again.getByRole("option", { name: "Tecidos SA" }));
  expect((again.getByRole("textbox", { name: "Supplier's Reference" }) as HTMLInputElement).value).toBe("");
});

test("an add with an SKU another item already has still asks the server: its refusal shows on the SKU field and as a notification", async () => {
  const onCreate = vi.fn(async () => ({ reason: "sku-taken" }));
  render(section({ onCreate }));
  fireEvent.click(screen.getByRole("button", { name: "Add Item" }));
  const add = within(screen.getByRole("dialog"));
  fireEvent.change(add.getByRole("textbox", { name: "Name" }), { target: { value: "Linen, Again" } });
  // The same SKU as Linen's, case aside.
  fireEvent.change(add.getByRole("textbox", { name: "SKU" }), { target: { value: "lin" } });
  await act(async () => fireEvent.submit(add.getByRole("textbox", { name: "Name" }).closest("form")!));
  expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ name: "Linen, Again", sku: "lin" }));
  // Refused: the form stays open as typed, the SKU field says why, and so does a notification.
  const sku = add.getByRole("textbox", { name: "SKU" }) as HTMLInputElement;
  expect(sku.value).toBe("lin");
  expect(sku.getAttribute("aria-invalid")).toBe("true");
  expect(within(sku.closest("form")!).getByRole("alert").textContent).toBe("Another item has that SKU.");
  // The notification, outside the form (inside the dialog, above it), says it too.
  const notifications = within(screen.getByRole("region", { name: "Communications" })).getAllByRole("alert");
  expect(notifications.map((alert) => alert.textContent)).toContain("Another item has that SKU.");
  // The item already listed stays once; no second row was shown at once.
  expect(table().getAllByText("LIN")).toHaveLength(1);
});
