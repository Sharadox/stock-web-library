"use client";
import { Suspense, use, useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Section, SectionAction } from "@sharadox/interface-web-library/section";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { SkeletonValue } from "@sharadox/interface-web-library/skeleton-value";
import { Tabs } from "@sharadox/interface-web-library/tabs";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { explainStockRefusal, STOCK_WORDS, say } from "@sharadox/stock-web-library/stock-words";
import { SupplierOrderCard } from "@sharadox/stock-web-library/supplier-order-card";
import { SupplierOrderForm } from "@sharadox/stock-web-library/supplier-order-form";
import styles from "./index.module.scss";
import type { ArrivalValues } from "@sharadox/stock-web-library/arrival-form/type";
import type { SupplierOrder, SupplierOrderLineState } from "@sharadox/stock-web-library/stock/type";
import type { SupplierOrderSectionProperties } from "@sharadox/stock-web-library/supplier-order-section/type";
import type { SupplierOrderValues } from "@sharadox/stock-web-library/supplier-order-form/type";
import type { ScreenAnswer, ScreenRefusal } from "@sharadox/interface-web-library/screen-action/type";

type Shown = Omit<SupplierOrderSectionProperties, "orders"> & { orders: readonly SupplierOrder[] | undefined };

/** An order with an arrival added, as it shows until the page reads it again. */
function arrive(order: SupplierOrder, { supplierOrderLineId, quantity, storageLocationId }: ArrivalValues) {
  const lines = order.lines.map((line) => {
    if (line.id !== supplierOrderLineId) return line;
    const arrivedQuantity = Math.round((line.arrivedQuantity + quantity) * 1000) / 1000;
    const state: SupplierOrderLineState = arrivedQuantity < line.quantity ? "partly-arrived" : "arrived";
    return {
      ...line,
      arrivedQuantity,
      state,
      arrivals: [...line.arrivals, { id: "", quantity, storageLocationId, arrivedAt: new Date() }],
    };
  });
  return {
    ...order,
    lines,
    state: lines.every((line) => line.state === "arrived") ? ("arrived" as const) : ("partly-arrived" as const),
  };
}

/** An order as typed, shown at once until the page reads the orders again. */
function typedOrder(
  id: string,
  { supplierPartyId, reference, lines }: SupplierOrderValues,
  { state, number, currency }: { state: "draft" | "placed"; number: string; currency: string },
): SupplierOrder {
  return {
    id,
    number,
    supplierPartyId,
    state,
    reference: reference || null,
    expectedOn: null,
    createdAt: new Date(),
    placedAt: state === "placed" ? new Date() : null,
    canceledAt: null,
    lines: lines.map((line, index) => ({
      id: `${id}-${index}`,
      supplierOrderId: id,
      stockItemId: line.stockItemId,
      quantity: line.quantity,
      unitCost: { amount: line.unitCostAmount, currency },
      arrivedQuantity: 0,
      state: "pending",
      arrivals: [],
    })),
    total: {
      amount: lines.reduce((sum, line) => sum + Math.round(line.quantity * line.unitCostAmount), 0),
      currency,
    },
  };
}

/** The groups of the tabs, by state. */
const GROUPS = [
  { value: "draft", words: STOCK_WORDS.order.drafts, states: ["draft"] },
  { value: "arriving", words: STOCK_WORDS.order.arriving, states: ["placed", "partly-arrived"] },
  { value: "arrived", words: STOCK_WORDS.order.arrived, states: ["arrived"] },
  { value: "canceled", words: STOCK_WORDS.order.canceled, states: ["canceled"] },
] as const;

/** The section: the orders in tabs by state, or a skeleton while they are on their way. */
function SectionView({
  locale,
  orders,
  suppliers,
  currency = "EUR",
  onCreate,
  onUpdate,
  onPlace,
  onCancel,
  onRecordArrival,
  hideTitle,
  ...card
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
  // Changes shown at once, by order id, with a loader until the server answers.
  const [shown, setShown] = useState<Record<string, { order: SupplierOrder; pending: boolean }>>({});

  const change = async (
    order: SupplierOrder,
    changed: SupplierOrder,
    action: () => Promise<boolean>,
    whilePending: SupplierOrder = changed,
  ): Promise<boolean> => {
    setShown((current) => ({ ...current, [order.id]: { order: whilePending, pending: true } }));
    const done = await action();
    setShown((current) => {
      const next = { ...current };
      if (done) next[order.id] = { order: changed, pending: false };
      else delete next[order.id];
      return next;
    });
    return done;
  };

  // New orders shown at once (a loader on each until the server answers), until the page reads the orders again.
  const [added, setAdded] = useState<{ order: SupplierOrder; pending: boolean }[]>([]);
  const [addedFor, setAddedFor] = useState(orders);
  if (addedFor !== orders) {
    setAddedFor(orders);
    setAdded((current) => current.filter(({ pending }) => pending));
  }
  // The form open: "" for a new order, a draft's id to edit it, null for none.
  const [editing, setEditing] = useState<string | null>(null);
  const [count, setCount] = useState(0);

  // The server answering the form's Save, and its refusal of the last one (shown on its field, the form kept open).
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState<ScreenRefusal | null>(null);
  const open = (id: string | null) => {
    setRefusal(null);
    setEditing(id);
  };
  /** Runs the form's Save with the form open and waiting: done, it closes; refused, it stays as typed. */
  const saveFrom = async (
    save: (send: (action: () => Promise<ScreenAnswer>) => () => Promise<ScreenAnswer>) => Promise<boolean>,
  ) => {
    let answer = null as ScreenAnswer;
    setRefusal(null);
    setSaving(true);
    const done = await save((action) => async () => (answer = await action()));
    setSaving(false);
    if (done) setEditing(null);
    else setRefusal(answer);
  };

  const create = async (
    values: SupplierOrderValues,
    place: boolean,
    send: (action: () => Promise<ScreenAnswer>) => () => Promise<ScreenAnswer>,
  ) => {
    const id = `new-${count}`;
    setCount(count + 1);
    const order = typedOrder(id, values, {
      state: place ? "placed" : "draft",
      number: say(STOCK_WORDS.order.newOrderName, locale),
      currency,
    });
    setAdded((current) => [...current, { order, pending: true }]);
    const done = await run(
      send(() =>
        onCreate!({
          supplierPartyId: values.supplierPartyId,
          ...(values.reference ? { reference: values.reference } : {}),
          lines: values.lines,
          place,
        }),
      ),
      say(place ? STOCK_WORDS.order.placed : STOCK_WORDS.order.draftSaved, locale),
    );
    setAdded((current) =>
      done
        ? current.map((entry) => (entry.order.id === id ? { order, pending: false } : entry))
        : current.filter((entry) => entry.order.id !== id),
    );
    return done;
  };

  const all = [...(orders ?? []).map((order) => shown[order.id] ?? { order, pending: false }), ...added];
  const editedOrder = editing ? all.find(({ order }) => order.id === editing)?.order : undefined;
  const update = async (
    order: SupplierOrder,
    values: SupplierOrderValues,
    send: (action: () => Promise<ScreenAnswer>) => () => Promise<ScreenAnswer>,
  ) => {
    const changed = {
      ...typedOrder(order.id, values, { state: "draft", number: order.number, currency }),
      createdAt: order.createdAt,
    };
    let done = false;
    await change(order, changed, async () => {
      done = await run(
        send(() => onUpdate!({ supplierOrderId: order.id, reference: values.reference || null, lines: values.lines })),
      );
      return done;
    });
    return done;
  };
  const list = (states: readonly string[]) => {
    const inGroup = all.filter(({ order }) => states.includes(order.state));
    if (inGroup.length === 0)
      return (
        <EmptyState
          compact
          icon="truck"
          title={say(STOCK_WORDS.order.noOrders, locale)}
          description={say(STOCK_WORDS.order.noOrdersText, locale)}
        />
      );
    return (
      <div className={styles.orders}>
        {inGroup.map(({ order, pending }) => (
          <SupplierOrderCard
            key={order.id}
            locale={locale}
            order={order}
            pending={pending}
            {...card}
            {...(onUpdate ? { onEdit: () => open(order.id) } : {})}
            onPlace={() =>
              void change(order, { ...order, state: "placed" }, () =>
                run(() => onPlace(order.id), say(STOCK_WORDS.order.placed, locale)),
              )
            }
            onCancel={() =>
              void change(order, { ...order, state: "canceled" }, () =>
                run(() => onCancel(order.id), say(STOCK_WORDS.order.canceledDone, locale)),
              )
            }
            onRecordArrival={async (arrival) => {
              let answer = null as ScreenAnswer;
              const arrived = arrive(order, arrival);
              // While the server answers, the order keeps its state (and its tab), so its open form stays.
              const done = await change(
                order,
                arrived,
                () =>
                  run(
                    async () => (answer = await onRecordArrival(arrival)),
                    say(STOCK_WORDS.order.arrivalRecorded, locale),
                  ),
                { ...arrived, state: order.state },
              );
              return done ? null : (answer ?? FAILED);
            }}
          />
        ))}
      </div>
    );
  };
  const creating = Boolean(onCreate && suppliers);
  const body = (
    <>
      {creating && (
        <SectionAction>
          <Button look="secondary" icon="plus" disabled={orders === undefined} onClick={() => open("")}>
            {say(STOCK_WORDS.order.newOrder, locale)}
          </Button>
        </SectionAction>
      )}
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={
          editedOrder
            ? `${say(STOCK_WORDS.order.edit, locale)} · ${editedOrder.number}`
            : say(STOCK_WORDS.order.newOrder, locale)
        }
        closeLabel={say(STOCK_WORDS.common.close, locale)}
      >
        {editing !== null && (
          <SupplierOrderForm
            key={editing}
            locale={locale}
            suppliers={suppliers ?? []}
            stockItems={card.stockItems}
            currency={currency}
            {...(editedOrder ? { order: editedOrder } : {})}
            pending={saving}
            refusal={refusal}
            onSubmit={(values, place) =>
              void saveFrom((send) => (editedOrder ? update(editedOrder, values, send) : create(values, place, send)))
            }
            onCancel={() => setEditing(null)}
          />
        )}
      </Dialog>
      {orders === undefined ? (
        <SkeletonValue width="24ch" label={say(STOCK_WORDS.common.loading, locale)} />
      ) : (
        <Tabs
          label={say(STOCK_WORDS.order.orders, locale)}
          defaultValue="arriving"
          keepMounted
          tabs={GROUPS.map((group) => ({
            value: group.value,
            label: say(group.words, locale),
            count: all.filter(({ order }) => (group.states as readonly string[]).includes(order.state)).length,
            panel: list(group.states),
          }))}
        />
      )}
    </>
  );
  return hideTitle ? (
    <div className={styles.section}>{body}</div>
  ) : (
    <Section title={say(STOCK_WORDS.order.orders, locale)} description={say(STOCK_WORDS.order.ordersText, locale)}>
      {body}
    </Section>
  );
}

/** The section once its orders are there. */
function LoadedSection({ orders, ...properties }: SupplierOrderSectionProperties) {
  return <SectionView {...properties} orders={orders instanceof Promise ? use(orders) : orders} />;
}

/** What a Record answers that failed without a refusal (offline, a crash): the form stays, nothing marked. */
const FAILED = { reason: "failed" };
/**
 * The stock's Supplier Orders, in tabs by state (Drafts, Arriving, Arrived, Canceled; Arriving first), one card per
 * order with Place Order, Record Arrival (the line, how much, and the location, chosen or scanned) and Cancel Order;
 * with `onCreate` and `suppliers`, New Supplier Order first (a supplier, lines of items with quantities and unit
 * costs, Save as Draft or Place Order), and with `onUpdate`, Edit on each draft (its lines and reference).
 * Each change shows at once (the state moves, the arrival adds up) with a loader until the server answers, taken back
 * if refused, with a notification either way.
 *
 * @example
 * <SupplierOrderSection locale="en" orders={orders} supplierName={name} stockItems={items} locations={locations} onPlace={place} onCancel={cancel} onRecordArrival={record} />
 */
export function SupplierOrderSection(properties: SupplierOrderSectionProperties) {
  return (
    <Suspense fallback={<SectionView {...properties} orders={undefined} />}>
      <LoadedSection {...properties} />
    </Suspense>
  );
}
