"use client";
import { useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { NumberField } from "@sharadox/interface-web-library/number-field";
import { Select } from "@sharadox/interface-web-library/select";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { REFERENCE_MAXIMUM_LENGTH } from "@sharadox/stock-web-library/stock";
import {
  explainStockRefusal,
  numberLocale,
  numberWords,
  STOCK_WORDS,
  say,
  unitSuffix,
} from "@sharadox/stock-web-library/stock-words";
import styles from "./index.module.scss";
import type { SupplierOrderFormProperties } from "@sharadox/stock-web-library/supplier-order-form/type";

/** A line as typed: each value empty until given. */
interface LineDraft {
  key: number;
  stockItemId: string;
  quantity: number | null;
  unitCost: number | null;
}

/** A currency's symbol as the locale writes it (`€`). */
const currencySymbol = (currency: string, locale: string) =>
  new Intl.NumberFormat(locale, { style: "currency", currency })
    .formatToParts(0)
    .find((part) => part.type === "currency")!.value;

/**
 * A supplier order's form: the supplier (fixed when editing a draft), the supplier's reference, then its lines, each
 * a stock item, a quantity and a unit cost (the supplier's known price for the item comes in by itself), with Add
 * Line and Remove; Cancel, Save as Draft and Place Order for a new order, Cancel and Save for a draft. Saving waits
 * for a supplier and complete lines.
 *
 * @example
 * <SupplierOrderForm locale="en" suppliers={suppliers} stockItems={items} onSubmit={(values, place) => save(values, place)} onCancel={close} />
 */
export function SupplierOrderForm({
  locale,
  suppliers,
  stockItems,
  currency = "EUR",
  order,
  onSubmit,
  onCancel,
  pending = false,
  refusal = null,
}: SupplierOrderFormProperties) {
  // Which Save was pressed, so its own button shows the loader.
  const [placing, setPlacing] = useState(false);
  const [supplierPartyId, setSupplierPartyId] = useState(order?.supplierPartyId ?? "");
  const [reference, setReference] = useState(order?.reference ?? "");
  const [lines, setLines] = useState<LineDraft[]>(
    order?.lines.map((line, index) => ({
      key: index,
      stockItemId: line.stockItemId,
      quantity: line.quantity,
      unitCost: line.unitCost.amount / 100,
    })) ?? [],
  );
  const [next, setNext] = useState(lines.length);
  const number = numberLocale(locale);
  const lineWord = say(STOCK_WORDS.order.line, locale);
  const change = (key: number, changed: Partial<LineDraft>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...changed } : line)));
  const chooseItem = (key: number, stockItemId: string) => {
    const known = stockItems
      .find(({ id }) => id === stockItemId)
      ?.suppliers?.find((supplier) => supplier.supplierPartyId === supplierPartyId);
    change(key, { stockItemId, ...(known ? { unitCost: known.unitCost.amount / 100 } : {}) });
  };
  const complete =
    supplierPartyId !== "" &&
    lines.length > 0 &&
    lines.every((line) => line.stockItemId !== "" && line.quantity !== null && line.unitCost !== null);
  const submit = (place: boolean) => {
    setPlacing(place);
    onSubmit(
      {
        supplierPartyId,
        reference: reference.trim(),
        lines: lines.map((line) => ({
          stockItemId: line.stockItemId,
          quantity: line.quantity!,
          unitCostAmount: Math.round(line.unitCost! * 100),
        })),
      },
      place,
    );
  };
  const saving = say(STOCK_WORDS.common.saving, locale);
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        submit(false);
      }}
    >
      {!order && (
        <Select
          label={say(STOCK_WORDS.order.supplier, locale)}
          placeholder={say(STOCK_WORDS.order.chooseSupplier, locale)}
          value={supplierPartyId}
          onChange={setSupplierPartyId}
          options={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }))}
        />
      )}
      <TextField
        label={say(STOCK_WORDS.order.reference, locale)}
        value={reference}
        onChange={(event) => setReference(event.target.value)}
        maxLength={REFERENCE_MAXIMUM_LENGTH}
        {...(refusal?.reason === "reference-invalid" ? { error: explainStockRefusal(refusal, locale) } : {})}
      />
      <ol className={styles.lines}>
        {lines.map((line, index) => {
          const named = `${lineWord} ${index + 1}`;
          const unit = stockItems.find(({ id }) => id === line.stockItemId)?.unit;
          return (
            <li key={line.key} className={styles.line}>
              <Select
                label={`${say(STOCK_WORDS.location.item, locale)} · ${named}`}
                placeholder={say(STOCK_WORDS.order.chooseItem, locale)}
                value={line.stockItemId}
                onChange={(value) => chooseItem(line.key, value)}
                options={stockItems.map((item) => ({ value: item.id, label: item.name }))}
              />
              <NumberField
                label={`${say(STOCK_WORDS.location.quantity, locale)} · ${named}`}
                words={numberWords(locale)}
                locale={number}
                value={line.quantity}
                onChange={(quantity) => change(line.key, { quantity })}
                min={0.001}
                step={1}
                decimals={3}
                suffix={unit && unitSuffix(unit)}
              />
              <NumberField
                label={`${say(STOCK_WORDS.item.unitCost, locale)} · ${named}`}
                words={numberWords(locale)}
                locale={number}
                value={line.unitCost}
                onChange={(unitCost) => change(line.key, { unitCost })}
                min={0}
                step={1}
                decimals={2}
                prefix={currencySymbol(currency, number)}
              />
              <Button
                type="button"
                look="plain"
                icon="close"
                aria-label={`${say(STOCK_WORDS.common.remove, locale)} · ${named}`}
                onClick={() => setLines((current) => current.filter(({ key }) => key !== line.key))}
              >
                {say(STOCK_WORDS.common.remove, locale)}
              </Button>
            </li>
          );
        })}
      </ol>
      <div className={styles.add}>
        <Button
          type="button"
          look="secondary"
          icon="plus"
          onClick={() => {
            setLines((current) => [...current, { key: next, stockItemId: "", quantity: null, unitCost: null }]);
            setNext(next + 1);
          }}
        >
          {say(STOCK_WORDS.order.addLine, locale)}
        </Button>
      </div>
      <div className={styles.buttons}>
        <Button type="button" look="plain" onClick={onCancel}>
          {say(STOCK_WORDS.common.cancel, locale)}
        </Button>
        {order ? (
          <Button type="submit" look="primary" disabled={!complete} pending={pending} pendingLabel={saving}>
            {say(STOCK_WORDS.common.save, locale)}
          </Button>
        ) : (
          <>
            <Button
              type="submit"
              look="secondary"
              disabled={!complete || (pending && placing)}
              pending={pending && !placing}
              pendingLabel={saving}
            >
              {say(STOCK_WORDS.order.saveDraft, locale)}
            </Button>
            <Button
              type="button"
              look="primary"
              icon="truck"
              disabled={!complete || (pending && !placing)}
              pending={pending && placing}
              pendingLabel={saving}
              onClick={() => submit(true)}
            >
              {say(STOCK_WORDS.order.place, locale)}
            </Button>
          </>
        )}
      </div>
    </form>
  );
}
