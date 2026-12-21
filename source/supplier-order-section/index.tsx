"use client";
import { Suspense, use, useMemo, useState } from "react";
import { Card } from "@sharadox/interface-web-library/card";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { SkeletonValue } from "@sharadox/interface-web-library/skeleton-value";
import { Tabs } from "@sharadox/interface-web-library/tabs";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { explainStockRefusal, STOCK_WORDS, say } from "@sharadox/stock-web-library/stock-words";
import { SupplierOrderCard } from "@sharadox/stock-web-library/supplier-order-card";
import styles from "./index.module.scss";
import type { ArrivalValues } from "@sharadox/stock-web-library/arrival-form/type";
import type { SupplierOrder, SupplierOrderLineState } from "@sharadox/stock-web-library/stock/type";
import type { SupplierOrderSectionProperties } from "@sharadox/stock-web-library/supplier-order-section/type";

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

/** The groups of the tabs, by state. */
const GROUPS = [
  { value: "draft", words: STOCK_WORDS.order.drafts, states: ["draft"] },
  { value: "arriving", words: STOCK_WORDS.order.arriving, states: ["placed", "partly-arrived"] },
  { value: "arrived", words: STOCK_WORDS.order.arrived, states: ["arrived"] },
  { value: "canceled", words: STOCK_WORDS.order.canceled, states: ["canceled"] },
] as const;

/** The section: the orders in tabs by state, or a skeleton while they are on their way. */
function SectionView({ locale, orders, onPlace, onCancel, onRecordArrival, ...card }: Shown) {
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

  const change = async (order: SupplierOrder, changed: SupplierOrder, action: () => Promise<boolean>) => {
    setShown((current) => ({ ...current, [order.id]: { order: changed, pending: true } }));
    const done = await action();
    setShown((current) => {
      const next = { ...current };
      if (done) next[order.id] = { order: changed, pending: false };
      else delete next[order.id];
      return next;
    });
  };

  const all = (orders ?? []).map((order) => shown[order.id] ?? { order, pending: false });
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
            onRecordArrival={(arrival) =>
              void change(order, arrive(order, arrival), () =>
                run(() => onRecordArrival(arrival), say(STOCK_WORDS.order.arrivalRecorded, locale)),
              )
            }
          />
        ))}
      </div>
    );
  };
  return (
    <Card title={say(STOCK_WORDS.order.orders, locale)}>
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
    </Card>
  );
}

/** The section once its orders are there. */
function LoadedSection({ orders, ...properties }: SupplierOrderSectionProperties) {
  return <SectionView {...properties} orders={orders instanceof Promise ? use(orders) : orders} />;
}

/**
 * The stock's Supplier Orders, in tabs by state (Drafts, Arriving, Arrived, Canceled; Arriving first), one card per
 * order with Place Order, Record Arrival (the line, how much, and the location, chosen or scanned) and Cancel Order.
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
