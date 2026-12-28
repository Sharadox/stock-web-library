"use client";
import { Suspense, use, useMemo, useState } from "react";
import { ActionMenu } from "@sharadox/interface-web-library/action-menu";
import { Button } from "@sharadox/interface-web-library/button";
import { Card } from "@sharadox/interface-web-library/card";
import { Section, SectionAction } from "@sharadox/interface-web-library/section";
import { DataTable } from "@sharadox/interface-web-library/data-table";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { StatusBadge } from "@sharadox/interface-web-library/status-badge";
import { useOptimisticList } from "@sharadox/interface-web-library/optimistic-list";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { StockItemForm } from "@sharadox/stock-web-library/stock-item-form";
import { StockPlaceList } from "@sharadox/stock-web-library/stock-place-list";
import {
  explainStockRefusal,
  formatQuantity,
  STOCK_WORDS,
  say,
  tableWords,
} from "@sharadox/stock-web-library/stock-words";
import styles from "./index.module.scss";
import type { StockItemValues } from "@sharadox/stock-web-library/stock-item-form/type";
import type { ScreenAnswer, ScreenRefusal } from "@sharadox/interface-web-library/screen-action/type";
import type { StockItemSectionProperties } from "@sharadox/stock-web-library/stock-item-section/type";
import type { StockItem } from "@sharadox/stock-web-library/stock/type";
import type { DataTableSort } from "@sharadox/interface-web-library/data-table/type";

type Shown = Omit<StockItemSectionProperties, "items"> & { items: readonly StockItem[] | undefined };

/** The id of an item shown at once, before the server's row has come in. */
const DRAFT_PREFIX = "new-";

/** A new item as it shows until the page reads it again: no stock yet. */
const draft = (values: StockItemValues): StockItem => ({
  id: `${DRAFT_PREFIX}${values.sku}`,
  ...values,
  suppliers: [],
  level: { onHand: 0, reserved: 0, free: 0, places: [] },
});

/**
 * How an item is known in the list: by its SKU, unique whatever its case, which the item shown at once and the
 * server's row share, so the server's row takes over as soon as the page reads the items again (never both).
 */
const skuKey = (item: StockItem) => item.sku.toLowerCase();

/** An item's suppliers as an edit shows them at once: those given, priced in the section's currency. */
const shownSuppliers = (item: StockItem, values: StockItemValues, currency: string) =>
  values.suppliers?.map(({ supplierPartyId, reference, unitCostAmount }) => ({
    supplierPartyId,
    reference: reference || null,
    unitCost: { amount: unitCostAmount, currency },
  })) ?? item.suppliers;

/** The card: Add Item, then the table, or skeleton rows while the items are on their way. */
function SectionView({
  locale,
  items,
  warehouseName,
  locationHref,
  suppliers,
  currency = "EUR",
  onCreate,
  onUpdate,
  onDelete,
  hideTitle,
}: Shown) {
  const words = useMemo(
    () => ({
      done: say(STOCK_WORDS.common.saved, locale),
      failed: say(STOCK_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainStockRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const list = useOptimisticList(items ?? [], skuKey);
  // Changes shown at once, by item id, until the page reads the items again.
  const [edited, setEdited] = useState<Record<string, StockItem>>({});
  // The form open: "" to add, an item's id to edit it, null for none.
  const [editing, setEditing] = useState<string | null>(null);
  // The server answering the form's Save, and its refusal of the last one (shown on its field, the form kept open).
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState<ScreenRefusal | null>(null);
  const editedItem = editing ? list.items.find(({ item }) => item.id === editing)?.item : undefined;
  const open = (id: string | null) => {
    setRefusal(null);
    setEditing(id);
  };

  /**
   * Shows the change at once and keeps the form open, waiting, until the server answers: done, it closes; refused,
   * the change goes back and the form stays as typed, the refusal on its field.
   */
  const save = async (values: StockItemValues) => {
    const item = editedItem;
    let answer = null as ScreenAnswer;
    const send = (action: () => Promise<ScreenAnswer>) => async () => (answer = await action());
    setRefusal(null);
    setSaving(true);
    let done: boolean;
    const create = () =>
      run(
        send(() => onCreate(values)),
        say(STOCK_WORDS.common.added, locale),
      );
    // An SKU already listed isn't shown twice, yet the server still decides: its refusal (`sku-taken`) shows on the
    // field and as a notification, never a Save that does nothing.
    if (!item) done = await list.add(draft(values), create);
    else {
      setEdited((shown) => ({
        ...shown,
        [item.id]: { ...item, ...values, suppliers: shownSuppliers(item, values, currency) },
      }));
      done = await run(send(() => onUpdate({ ...values, stockItemId: item.id })));
      if (!done)
        setEdited((shown) => {
          const back = { ...shown };
          delete back[item.id];
          return back;
        });
    }
    setSaving(false);
    if (done) setEditing(null);
    else setRefusal(answer);
  };

  const quantity = (item: StockItem, value: number) => formatQuantity(value, item.unit, locale);
  const pending = new Set(list.items.filter(({ pending }) => pending).map(({ item }) => item.id));
  // An item shown at once is changed only once the server's row has taken over (it has no id of its own yet).
  const waiting = (item: StockItem) => pending.has(item.id) || item.id.startsWith(DRAFT_PREFIX);
  // By name, A to Z, from the start, so the phone's sort select says the order the items are in.
  const [sort, setSort] = useState<DataTableSort>({ key: "name", direction: "ascending" });
  const order = sort.direction === "ascending" ? 1 : -1;
  const rows =
    items === undefined
      ? undefined
      : list.items
          .map(({ item }) => edited[item.id] ?? item)
          .toSorted((first, second) => first.name.localeCompare(second.name) * order);
  const card = (
    <Card>
      <SectionAction>
        <Button look="secondary" icon="plus" disabled={items === undefined} onClick={() => open("")}>
          {say(STOCK_WORDS.item.add, locale)}
        </Button>
      </SectionAction>
      <DataTable<StockItem>
        caption={say(STOCK_WORDS.item.items, locale)}
        rows={rows}
        identify={(item) => item.id}
        words={tableWords(locale)}
        primary="name"
        sort={sort}
        onSortChange={setSort}
        columns={[
          {
            key: "name",
            label: say(STOCK_WORDS.item.name, locale),
            sortable: true,
            wrap: true,
            cell: (item) => (
              <span className={pending.has(item.id) ? `${styles.name} ${styles.pending}` : styles.name}>
                <strong>{item.name}</strong>
                <small>{item.sku}</small>
              </span>
            ),
          },
          {
            key: "unit",
            label: say(STOCK_WORDS.item.unit, locale),
            cell: (item) => say(STOCK_WORDS.unit[item.unit], locale),
          },
          {
            key: "on-hand",
            label: say(STOCK_WORDS.item.onHand, locale),
            align: "end",
            cell: (item) => quantity(item, item.level.onHand),
          },
          {
            key: "reserved",
            label: say(STOCK_WORDS.item.reserved, locale),
            align: "end",
            cell: (item) => quantity(item, item.level.reserved),
          },
          {
            key: "free",
            label: say(STOCK_WORDS.item.free, locale),
            align: "end",
            cell: (item) => (
              <span className={styles.free}>
                {quantity(item, item.level.free)}
                {item.minimum !== null && item.level.free < item.minimum && (
                  <StatusBadge tone="warning">{say(STOCK_WORDS.item.belowMinimum, locale)}</StatusBadge>
                )}
              </span>
            ),
          },
          {
            key: "where",
            label: say(STOCK_WORDS.item.where, locale),
            wrap: true,
            cell: (item) => (
              <StockPlaceList
                locale={locale}
                places={item.level.places}
                unit={item.unit}
                warehouseName={warehouseName}
                locationHref={locationHref}
              />
            ),
          },
        ]}
        actions={(item) => (
          <ActionMenu
            label={`${say(STOCK_WORDS.common.more, locale)} · ${item.name}`}
            items={[
              {
                key: "edit",
                label: say(STOCK_WORDS.common.edit, locale),
                icon: "pencil",
                disabled: waiting(item),
                onSelect: () => open(item.id),
              },
              ...(onDelete
                ? [
                    {
                      key: "delete",
                      label: say(STOCK_WORDS.common.delete, locale),
                      icon: "trash" as const,
                      tone: "danger" as const,
                      disabled: waiting(item),
                      onSelect: () =>
                        void list.remove(skuKey(item), () =>
                          run(() => onDelete(item.id), say(STOCK_WORDS.common.deleted, locale)),
                        ),
                    },
                  ]
                : []),
            ]}
          />
        )}
        empty={
          <EmptyState
            compact
            icon="package"
            title={say(STOCK_WORDS.item.noItems, locale)}
            description={say(STOCK_WORDS.item.noItemsText, locale)}
          />
        }
      />
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={say(editedItem ? STOCK_WORDS.item.edit : STOCK_WORDS.item.add, locale)}
        closeLabel={say(STOCK_WORDS.common.close, locale)}
      >
        {editing !== null && (
          <StockItemForm
            key={editing}
            locale={locale}
            item={editedItem && (edited[editedItem.id] ?? editedItem)}
            {...(suppliers ? { suppliers, currency } : {})}
            pending={saving}
            refusal={refusal}
            onSubmit={(values) => void save(values)}
            onCancel={() => setEditing(null)}
          />
        )}
      </Dialog>
    </Card>
  );
  return hideTitle ? (
    card
  ) : (
    <Section title={say(STOCK_WORDS.item.items, locale)} description={say(STOCK_WORDS.item.itemsText, locale)}>
      {card}
    </Section>
  );
}

/** The section once its items are there. */
function LoadedSection({ items, ...properties }: StockItemSectionProperties) {
  return <SectionView {...properties} items={items instanceof Promise ? use(items) : items} />;
}

/**
 * The stock's Items: the catalogue in a table (a card list on phones) with each item's stock on hand, reserved and
 * free (marked below its minimum), and where it is; Add Item first, then Edit and Delete per item in a dialog. An
 * added item shows at once, an edited one changes at once and a deleted one goes at once, with a loader until the
 * server answers, taken back if refused, with a notification either way. While the items are on their way, the
 * card shows with skeleton rows and Add disabled.
 *
 * @example
 * <StockItemSection locale="en" items={items} warehouseName={name} onCreate={create} onUpdate={update} onDelete={remove} />
 */
export function StockItemSection(properties: StockItemSectionProperties) {
  return (
    <Suspense fallback={<SectionView {...properties} items={undefined} />}>
      <LoadedSection {...properties} />
    </Suspense>
  );
}
