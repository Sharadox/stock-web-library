"use client";
import { useState } from "react";
import { formatMoney } from "@sharadox/money-web-library/money-format";
import { Button } from "@sharadox/interface-web-library/button";
import { Card } from "@sharadox/interface-web-library/card";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { StatusBadge } from "@sharadox/interface-web-library/status-badge";
import { ArrivalForm } from "@sharadox/stock-web-library/arrival-form";
import {
  explainStockRefusal,
  formatQuantity,
  lineStateWords,
  numberLocale,
  orderStateWords,
  STOCK_WORDS,
  say,
} from "@sharadox/stock-web-library/stock-words";
import styles from "./index.module.scss";
import type { ArrivalValues } from "@sharadox/stock-web-library/arrival-form/type";
import type { StatusTone } from "@sharadox/interface-web-library/status-badge/type";
import type { SupplierOrderCardProperties } from "@sharadox/stock-web-library/supplier-order-card/type";
import type { SupplierOrderLineState, SupplierOrderState } from "@sharadox/stock-web-library/stock/type";

/** Each state's tone. */
const TONE: Record<SupplierOrderState | SupplierOrderLineState, StatusTone> = {
  draft: "neutral",
  placed: "accent",
  pending: "warning",
  "partly-arrived": "warning",
  arrived: "success",
  canceled: "neutral",
};

/** The refusals of an arrival about its quantity, shown on its field. */
const QUANTITY_REFUSALS = ["arrival-too-much", "quantity-invalid"];
/**
 * One supplier order's card: its number, supplier, state, expected day, lines (each with what arrived of it) and
 * total, with the actions its state allows: Edit and Place Order (a draft), Record Arrival (placed, partly arrived), and
 * Cancel Order (before anything arrived, asked again in a dialog).
 *
 * @example
 * <SupplierOrderCard locale="en" order={order} supplierName={name} stockItems={items} locations={locations} onPlace={place} />
 */
export function SupplierOrderCard({
  locale,
  order,
  pending = false,
  supplierName,
  stockItems,
  locations,
  warehouseName,
  onPlace,
  onEdit,
  onCancel,
  onRecordArrival,
}: SupplierOrderCardProperties) {
  const [dialog, setDialog] = useState<"arrival" | "cancel" | null>(null);
  // The server answering Record, and its refusal's words on the quantity.
  const [recording, setRecording] = useState(false);
  const [arrivalError, setArrivalError] = useState<string | null>(null);
  const record = async (arrival: ArrivalValues) => {
    setArrivalError(null);
    setRecording(true);
    const answer = await onRecordArrival!(arrival);
    setRecording(false);
    if (!answer) setDialog(null);
    else if (QUANTITY_REFUSALS.includes(answer.reason)) setArrivalError(explainStockRefusal(answer, locale));
  };
  const item = (stockItemId: string) => stockItems.find(({ id }) => id === stockItemId);
  const { state } = order;
  const canPlace = onPlace && state === "draft";
  const canEdit = onEdit && state === "draft";
  const canArrive = onRecordArrival && (state === "placed" || state === "partly-arrived");
  const canCancel = onCancel && (state === "draft" || state === "placed");
  const description = [
    supplierName(order.supplierPartyId),
    order.reference && `${say(STOCK_WORDS.order.reference, locale)}: ${order.reference}`,
    order.expectedOn &&
      `${say(STOCK_WORDS.order.expected, locale)}: ${new Date(`${order.expectedOn}T12:00:00Z`).toLocaleDateString(numberLocale(locale), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className={pending ? styles.pending : undefined} aria-busy={pending || undefined}>
      <Card
        title={order.number}
        description={description}
        action={<StatusBadge tone={TONE[state]}>{orderStateWords(state, locale)}</StatusBadge>}
        actionPlace="head"
      >
        <ul className={styles.lines} aria-label={`${say(STOCK_WORDS.order.line, locale)} · ${order.number}`}>
          {order.lines.map((line) => {
            const unit = item(line.stockItemId)?.unit ?? "piece";
            return (
              <li key={line.id} className={styles.line}>
                <span className={styles.what}>
                  <strong>{item(line.stockItemId)?.name ?? line.stockItemId}</strong>
                  <small>
                    {formatQuantity(line.quantity, unit, locale)} · {formatMoney(line.unitCost, numberLocale(locale))}
                  </small>
                </span>
                {state !== "draft" && state !== "canceled" && (
                  <span className={styles.arrived}>
                    <small>
                      {say(STOCK_WORDS.order.arrivedOf, locale)} {formatQuantity(line.arrivedQuantity, unit, locale)}
                    </small>
                    <StatusBadge tone={TONE[line.state]}>{lineStateWords(line.state, locale)}</StatusBadge>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <p className={styles.total}>
          <span>{say(STOCK_WORDS.order.total, locale)}</span>
          <strong>{formatMoney(order.total, numberLocale(locale))}</strong>
        </p>
        {(canPlace || canEdit || canArrive || canCancel) && (
          <div className={styles.buttons}>
            {canCancel && (
              <Button look="secondary" disabled={pending} onClick={() => setDialog("cancel")}>
                {say(STOCK_WORDS.order.cancel, locale)}
              </Button>
            )}
            {canEdit && (
              <Button look="secondary" icon="pencil" disabled={pending} onClick={onEdit}>
                {say(STOCK_WORDS.common.edit, locale)}
              </Button>
            )}
            {canArrive && (
              <Button
                look="primary"
                icon="package"
                disabled={pending}
                onClick={() => {
                  setArrivalError(null);
                  setDialog("arrival");
                }}
              >
                {say(STOCK_WORDS.order.recordArrival, locale)}
              </Button>
            )}
            {canPlace && (
              <Button look="primary" icon="truck" disabled={pending} pending={pending} onClick={onPlace}>
                {say(STOCK_WORDS.order.place, locale)}
              </Button>
            )}
          </div>
        )}
      </Card>
      <Dialog
        open={dialog === "arrival"}
        onClose={() => setDialog(null)}
        title={`${say(STOCK_WORDS.arrival.title, locale)} · ${order.number}`}
        closeLabel={say(STOCK_WORDS.common.close, locale)}
      >
        {dialog === "arrival" && (
          <ArrivalForm
            locale={locale}
            lines={order.lines}
            stockItems={stockItems}
            locations={locations}
            warehouseName={warehouseName}
            pending={recording}
            error={arrivalError}
            onCancel={() => setDialog(null)}
            onSubmit={(arrival) => void record(arrival)}
          />
        )}
      </Dialog>
      <Dialog
        open={dialog === "cancel"}
        onClose={() => setDialog(null)}
        title={`${say(STOCK_WORDS.order.cancel, locale)} · ${order.number}`}
        closeLabel={say(STOCK_WORDS.common.close, locale)}
      >
        <p className={styles.question}>{say(STOCK_WORDS.order.cancelText, locale)}</p>
        <div className={styles.buttons}>
          <Button look="plain" onClick={() => setDialog(null)}>
            {say(STOCK_WORDS.order.keep, locale)}
          </Button>
          <Button
            look="danger"
            onClick={() => {
              setDialog(null);
              onCancel!();
            }}
          >
            {say(STOCK_WORDS.order.cancel, locale)}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
